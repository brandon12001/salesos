import type {Activity, Contact, Lead, State, Task} from '../types';
import {core} from './core';
import {conversationIndex, type CallContext} from './conversationHistory';
import {checkedGreeting, emailMergeData} from './emailMerge';
import {channel, taskRestriction} from './intelligence/eligibility';
import {isDue, localDate, protectedTask} from './intelligence/evidence';
import {fridayView} from './fridayCalls';
import {restrictedRoutineEmail} from './kpiFirst';

export type DraftSource = {callId:string} | {taskId:string};
export type Wording = {subject:string; body:string};
type Prepared = Wording & {evidence:string; missedCallBody?:string};
type ContactCopy = Partial<Wording> & {leadId:string; evidence?:string; hold?:boolean; holdReason?:string; from?:string; missedCallBody?:string};
type Preferences = {version:1; bcc:string; companies?:Record<string,Prepared>; contacts?:Record<string,ContactCopy>};
export type OutlookDraft = Wording & {to:string; bcc:string; name:string; company:string; contactId:string; methodId:string; stamp:string; brief:string; needsWording:boolean};
const emailAddress = /^[A-Z0-9!$'*+_~.^{}|=-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i;

export function singleAddress(value:string){
  return typeof value==='string' && value.length<=254 && emailAddress.test(value) && value===value.trim() && !value.startsWith('.') && !value.includes('..') && !value.includes('.@');
}
export function outlookPreferences(s:State):Preferences{
  const data=s.meta.outlookEmail as Preferences|undefined;
  return data?.version===1 ? data : {version:1,bcc:''};
}
export function setOutlookBcc(s:State,address:string){
  const bcc=address.trim();
  if(bcc && !singleAddress(bcc))throw Error('Enter one valid Bcc email address.');
  if(s.meta.outlookEmail && (s.meta.outlookEmail as Preferences).version!==1)throw Error('This workspace uses a newer draft format.');
  s.meta.outlookEmail={...outlookPreferences(s),bcc};
}
function validCopy(copy:Partial<Wording>|undefined):copy is Wording{
  return !!copy && typeof copy.subject==='string' && !!copy.subject.trim() && copy.subject.length<=150 && !/[\r\n\x00-\x1f]/.test(copy.subject) &&
    typeof copy.body==='string' && !!copy.body.trim() && copy.body.length<=1600 && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(copy.body);
}
export function outlookLink(draft:Wording & {to:string;bcc:string}){
  if(!singleAddress(draft.to) || (draft.bcc && !singleAddress(draft.bcc)) || !validCopy(draft))return '';
  const address=draft.to.split('@').map(encodeURIComponent).join('@');
  const body=draft.body.replace(/\r\n|\r|\n/g,'\r\n');
  return 'mailto:'+address+'?'+(draft.bcc?'bcc='+encodeURIComponent(draft.bcc)+'&':'')+'subject='+encodeURIComponent(draft.subject)+'&body='+encodeURIComponent(body);
}
// Bind private, prewritten copy to the research or conversation it was prepared from.
export function evidenceKey(parts:string[]){
  const input=JSON.stringify(parts);
  let hash=2166136261;
  for(let i=0;i<input.length;i++)hash=Math.imul(hash^input.charCodeAt(i),16777619);
  return (hash>>>0).toString(16);
}
function coldWording(l:Lead):Wording{
  const sector=l.standardisedIndustry||l.industryCategory||l.sector||'';
  if(/executive search/i.test(sector))return {subject:'Sterling value of overseas search fees',body:'I work with search firms on the sterling value of overseas fees. If a retainer is agreed in another currency, the exchange rate can move before the final instalment arrives.\n\nWhen that comes up, do you set a sterling rate at the start of the search or convert as each payment lands?'};
  if(/staff|recruit|payroll/i.test(sector))return {subject:'Currency on overseas placements',body:'I’m with Lumon. If you bill a client in one currency and pay a contractor in another, the sterling margin can change between agreeing the fee and running payroll.\n\nDoes that gap come up on any of your placements?'};
  if(/machin|equipment|wholesale|manufactur|distribut|import/i.test(sector))return {subject:'Exchange rates on supplier orders',body:'I work with businesses that quote a UK customer before an overseas supplier invoice is due. A rate move between those dates can change the margin on the order.\n\nIf that comes up for you, when do you usually fix the sterling cost?'};
  return {subject:'A question about international payments',body:'I’m with Lumon. We help businesses compare what reaches their account after a currency conversion.\n\nDo you ever invoice or pay in a currency other than sterling, or is everything settled in pounds?'};
}
type CopyChoice={copy:Wording|null;evidence:string};
function chooseCopy(s:State,l:Lead,c:Contact,prior:CallContext|undefined,now:Date,recentMissedCall:boolean):CopyChoice|null{
  const preferences=outlookPreferences(s);
  let copy:(Wording & {missedCallBody?:string})|null=null;
  let evidence:string;
  if(prior){
    const prepared=preferences.contacts?.[c.id];
    evidence=evidenceKey([prior.id,prior.outcome,prior.notes,prior.followUpNotes]);
    if(['Negative nurture','Closed lost','Disqualified','Take Me Off the List'].includes(prior.outcome))return null;
    if(prepared?.leadId===l.id && prepared.evidence===evidence){
      if(prepared.hold || (prepared.from&&localDate(now)<prepared.from))return null;
      if(validCopy(prepared))copy=prepared;
    }
  }else{
    const prepared=preferences.companies?.[l.id];
    evidence=evidenceKey([l.company,l.businessDescription||'',l.sector||'',l.standardisedIndustry||'']);
    copy=prepared?.evidence===evidence&&validCopy(prepared)?prepared:coldWording(l);
  }
  // The ordinary copy remains suitable before a call or when returning later.
  // Outlook supplies the user's work signature; avoid duplicating its sender.
  const missed=copy&&recentMissedCall?{subject:copy.subject,body:copy.missedCallBody}:undefined;
  const body=validCopy(missed)?missed.body:copy?.body;
  return {evidence,copy:copy?{subject:copy.subject,body:checkedGreeting(c.name,c.firstName)+'\n\n'+body+'\n\nKind regards,'}:null};
}
function sameEmailTask(t:Task,l:Lead,c:Contact,methodId:string){
  return t.leadId===l.id&&t.status==='pending'&&t.type==='email'&&t.contactId===c.id&&(!t.methodId||t.methodId===methodId);
}
function routineAfterCall(s:State,sourceTask:Task,l:Lead,c:Contact,methodId:string,now:Date){
  return s.tasks.find(t=>sameEmailTask(t,l,c,methodId)&&!protectedTask(t)&&!t.dueTime&&['sequence','followup'].includes(t.origin)&&
    (isDue(t,now)||sourceTask.dedupeKey==='call-supply:'+t.id||
      (sourceTask.origin==='sequence'&&t.origin==='sequence'&&typeof sourceTask.stepIndex==='number'&&t.stepIndex===sourceTask.stepIndex+1))&&
    !s.activities.some(a=>a.taskId===t.id&&a.outcome==='Snoozed'));
}
function previousSend(s:State,to:string,subject:string,now:Date){
  const address=to.toLowerCase(),today=localDate(now);
  return s.activities.some(a=>{
    if(!a.emailRecipient && (a.type!=='Task'||!a.taskId||localDate(new Date(a.at))!==today))return false;
    let recipient=a.emailRecipient;
    if(!recipient){
      const t=s.tasks.find(t=>t.id===a.taskId&&t.type==='email'&&t.status==='completed'&&a.outcome!=='Snoozed'&&/sent|completed/i.test(a.outcome));
      const l=t&&s.leads.find(l=>l.id===t.leadId);
      if(l&&t?.contactId)recipient=channel(s,l,'email',t.contactId,t.methodId)?.method.value;
    }
    return recipient?.trim().toLowerCase()===address && (localDate(new Date(a.at))===today||a.emailSubject===subject);
  });
}
function sourceContext(s:State,source:DraftSource,now:Date){
  let call:Activity|undefined;
  if('callId' in source){
    call=s.activities.find(a=>a.id===source.callId&&a.type==='Call');
    if(!call||(call.callOutcome?call.callOutcome!=='no_answer':call.outcome!=='No answer')||localDate(new Date(call.at))!==localDate(now))return null;
    if(s.activities.some(a=>a.sourceCallId===call!.id))return null;
  }
  const t=s.tasks.find(t=>t.id===('taskId' in source?source.taskId:call?.taskId));
  if(!t || (call ? t.status!=='completed'||t.leadId!==call.leadId : t.type!=='email'||!isDue(t,now)||restrictedRoutineEmail(s,t,now)))return null;
  const l=s.leads.find(l=>l.id===t.leadId),cid=call?call.contactId:t.contactId;
  if(!l||!cid)return null;
  return {call,t,l,cid};
}
function contactHold(s:State,l:Lead,cid:string,now:Date){
  const prepared=outlookPreferences(s).contacts?.[cid];
  if(prepared?.leadId!==l.id)return '';
  if(prepared.hold)return typeof prepared.holdReason==='string'&&prepared.holdReason.trim()?prepared.holdReason.trim().slice(0,300):'Email is on hold for this contact.';
  if(prepared.from&&localDate(now)<prepared.from)return 'Email is held until '+prepared.from+'.';
  return '';
}
export function outlookDraftHold(s:State,source:DraftSource,now:Date){
  const context=sourceContext(s,source,now);
  if(!context)return null;
  const {l,cid}=context,reason=contactHold(s,l,cid,now),contact=l.contacts.find(c=>c.id===cid);
  return reason&&contact?{name:contact.name,company:l.company,reason}:null;
}
function resolveDraft(s:State,source:DraftSource,now:Date){
  const context=sourceContext(s,source,now);
  if(!context)return null;
  const {call,t,l,cid}=context;
  if(contactHold(s,l,cid,now))return null;
  const route=channel(s,l,'email',cid,call?undefined:t.methodId);
  if(!route||!singleAddress(route.method.value))return null;
  const {contact:c,method}=route, to=method.value;
  const check=call?{...t,type:'email' as const,status:'pending',origin:'missed_call_email',contactId:cid,methodId:method.id,isCommitment:false}:t;
  const restrictions=call&&t.fridayCallDate===localDate(now)?fridayView(s):s;
  if(taskRestriction(restrictions,check,now,true,false))return null;
  // Preserve timed promises and snoozes. A missed dial never brings them forward.
  if(call&&s.tasks.some(p=>p.leadId===l.id&&p.status==='pending'&&(!p.contactId||p.contactId===cid)&&
      (protectedTask(p)||p.type==='email'&&(p.dueTime||s.activities.some(a=>a.taskId===p.id&&a.outcome==='Snoozed')))&&!isDue(p,now)))return null;
  const merge=emailMergeData(s);
  if(merge.batches.some(b=>!b.closedAt&&b.rows.some(r=>r.status==='pending'&&r.email.toLowerCase()===to.toLowerCase())))return null;
  const history=conversationIndex(s,now).get(l.id)?.contacts.get(c.id);
  if(history?.brief&&history.brief.time>=(history.conversation?.time??0)){
    const brief=s.activities.find(a=>a.id===history.brief!.id);
    if(brief?.answerReason==='Declined to speak')return null;
  }
  const elapsed=call?now.getTime()-new Date(call.at).getTime():-1;
  const recentMissedCall=!!call&&elapsed>=0&&elapsed<=30*60*1000;
  const choice=chooseCopy(s,l,c,history?.conversation,now,recentMissedCall);
  if(!choice || previousSend(s,to,choice.copy?.subject||'',now))return null;
  const copy=choice.copy||{subject:'',body:''};
  const prior=history?.conversation;
  const brief=['Draft a short UK business email from '+emailMergeData(s).sender+' at Lumon to '+c.name+' at '+l.company+'.',
    'Give me a subject and two short paragraphs with one relevant question. I will add the greeting and sign-off. Use only the information below. Respect the buyer’s timing and channel. If the record calls for waiting, say so.',
    'Company: '+(l.businessDescription||l.sector||l.company),
    prior?'Last conversation with this person: '+[prior.outcome,prior.notes,prior.followUpNotes].filter(Boolean).join(' · '):'There is no recorded conversation with this person.',
    call?(recentMissedCall?'I just tried calling and got no answer.':'I tried calling earlier today and got no answer.'):'This is an email task.'+(t.origin==='post_call'?' '+[t.objective,t.description].filter(Boolean).join(' · '):'')].join('\n\n');
  const bcc=outlookPreferences(s).bcc||'';
  if(bcc&&!singleAddress(bcc))return null;
  const emailTask=call?routineAfterCall(s,t,l,c,method.id,now):t;
  const draft:OutlookDraft={...copy,to,bcc,brief,needsWording:!choice.copy,name:c.name,company:l.company,contactId:c.id,methodId:method.id,
    stamp:JSON.stringify([source,l.id,c.id,method.id,to,bcc,choice.evidence,copy.subject,copy.body,emailTask?.id||''])};
  return {l,c,method,call,emailTask,draft,evidence:choice.evidence};
}
export function buildOutlookDraft(s:State,source:DraftSource,now:Date){return resolveDraft(s,source,now)?.draft||null}

// For newly recorded conversations a user can prepare wording with their existing
// AI account and keep it in the workspace for subsequent calls to this contact.
export function saveConversationWording(s:State,source:DraftSource,stamp:string,wording:Wording,now:Date){
  const live=resolveDraft(s,source,now);
  if(!live||!live.draft.needsWording||live.draft.stamp!==stamp||!validCopy(wording)||wording.body.length>1250)throw Error('Review the current contact, subject and message first.');
  const prefs=outlookPreferences(s);
  s.meta.outlookEmail={...prefs,contacts:{...prefs.contacts,[live.c.id]:{leadId:live.l.id,evidence:live.evidence,subject:wording.subject.trim(),body:wording.body.trim()}}};
}

export function confirmMissedEmail(s:State,callId:string,stamp:string,subject:string,now:Date){
  const live=resolveDraft(s,{callId},now);
  if(!live||live.draft.needsWording||live.draft.stamp!==stamp||!validCopy({subject,body:'confirmed'}))throw Error('The draft or contact has changed. Review the current draft before recording a send.');
  const {l,c,method,draft}=live;
  const t:Task=live.emailTask||core.addTask(s,l,'email','Email after missed call · '+l.company,localDate(now),{origin:'missed_call_email',dedupeKey:'missed-call-email:'+callId,contactId:c.id,methodId:method.id});
  if(!t)throw Error('This contact is no longer available for email.');
  t.contactId=c.id;t.methodId=method.id;
  const result=core.completeTask(s,t,{outcome:'Email sent (manually confirmed)',notes:'To: '+draft.to+'\nPrepared subject: '+subject});
  if(result.error)throw Error(result.error);
  const activity=s.activities.slice().reverse().find(a=>a.taskId===t.id && a.type==='Task')!;
  Object.assign(activity,{contactId:c.id,emailRecipient:draft.to,emailSubject:subject,sourceCallId:callId});
  return activity;
}
