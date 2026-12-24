import type {Lead,State,Task} from '../types';
import {core} from './core';
import {companyIdentity,seniorRole,roleRank} from './seniorRoles';
import {channel,leadRestriction,taskRestriction} from './intelligence/eligibility';
import {conversationIndex} from './conversationHistory';
import {checkedGreeting,emailMergeData} from './emailMerge';
import {outlookLink,outlookPreferences,singleAddress} from './outlookDraft';
import {isDue,localDate,protectedTask,validDate} from './intelligence/evidence';
export type SeedRow={rank:number;company:string;fact:string;source:string;subject:string;body:string;hold?:boolean;holdReason?:string;matchName?:string};
type Opened={leadId:string;contactId:string;methodId:string;to:string;bcc:string;subject:string;body:string;openedAt:string};
type Entry=SeedRow & {opened?:Opened;sentAt?:string;activityId?:string;followUp?:string};
type Data={version:1;rows:Entry[];followUpDate:string};
export function emailModeData(s:State):Data{
 const d=s.meta.emailMode as Data|undefined;
 return d?.version===1&&Array.isArray(d.rows)&&validDate(d.followUpDate)?d:{version:1,rows:[],followUpDate:'2027-01-04'};
}
const key=(r:SeedRow)=>companyIdentity(r.company);
const clean=(v:unknown,max:number)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v);
export function parseEmailModePack(input:string):SeedRow[]{
 const p=JSON.parse(input);
 if(p?.version!==1||!Array.isArray(p.rows)||!p.rows.length||p.rows.length>2000)throw Error('Expected a version 1 protected-account pack with 1–2,000 rows.');
 const seen=new Set<string>();
 return p.rows.map((r:SeedRow)=>{
   if(!r||!Number.isInteger(r.rank)||r.rank<1||!clean(r.company,180)||!key(r)||seen.has(key(r))||!clean(r.fact,1000)||!clean(r.source,500)||!clean(r.subject,150)||/[\r\n]/.test(r.subject)||!clean(r.body,800)||r.body.split(/\s+/).length>100||/\{\{|\}\}|\bKind regards\b|^Hi\s/m.test(r.body)||r.matchName!==undefined&&!clean(r.matchName,180)||r.holdReason!==undefined&&(!r.hold||!clean(r.holdReason,260))||r.hold!==undefined&&typeof r.hold!=='boolean')throw Error('Invalid or duplicate company in pack: '+String(r?.company||'unknown'));
   seen.add(key(r));return {rank:r.rank,company:r.company,fact:r.fact,source:r.source,subject:r.subject,body:r.body,...(r.matchName?{matchName:r.matchName}:{}),...(r.hold?{hold:true}:{}),...(r.holdReason?{holdReason:r.holdReason}:{})};
 });
}
export function importEmailModePack(s:State,input:string){
 const data=emailModeData(s);
 if(s.meta.emailMode&&s.meta.emailMode!==data)throw Error('Unsupported Email Mode format.');
 const rows=parseEmailModePack(input),old=new Map(data.rows.map(r=>[key(r),r]));
 for(const r of rows){const prior=old.get(key(r));if(!prior)old.set(key(r),r);else if(!prior.sentAt&&!prior.opened)old.set(key(r),r);}
 s.meta.emailMode={...data,rows:[...old.values()].sort((a,b)=>a.rank-b.rank)};
}
export function setEmailModeDate(s:State,date:string,now:Date){
 if(!validDate(date)||date<=localDate(now)||[0,6].includes(new Date(date+'T12:00:00').getDay()))throw Error('Choose a future weekday.');
 s.meta.emailMode={...emailModeData(s),followUpDate:date};
}
const emailActivity=(s:State,a:State['activities'][number])=>!!a.emailRecipient||!!a.taskId&&s.tasks.some(t=>t.id===a.taskId&&t.type==='email'&&t.status==='completed')&&/sent|completed/i.test(a.outcome);
const recent=(a:State['activities'][number],now:Date)=>+now-Date.parse(a.at)>=0&&+now-Date.parse(a.at)<30*86400000;
const addr=(v:string)=>v.trim().toLowerCase();
export type QueueRow={entry:Entry;lead?:Lead;status:'ready'|'missing'|'held'|'opened'|'sent';reason:string;draft?:Opened;task?:Task};
import type {RouteCheck} from './outreach';
export function emailModeQueue(s:State,now:Date,check?:RouteCheck):QueueRow[]{
 const data=emailModeData(s),history=conversationIndex(s,now),bcc=outlookPreferences(s).bcc,emails=s.activities.filter(a=>emailActivity(s,a)&&recent(a,now));
 const matches=new Map<string,Lead[]>();for(const l of s.leads){const k=companyIdentity(l.company);matches.set(k,[...(matches.get(k)||[]),l]);}
 const used=new Set<string>(),usedLead=new Set<string>();
 for(const r of data.rows)if(r.opened){used.add(addr(r.opened.to));usedLead.add(r.opened.leadId);}
 return [...data.rows].sort((a,b)=>a.rank-b.rank).map(entry=>{
  const result=(status:QueueRow['status'],reason:string,lead?:Lead):QueueRow=>({entry,status,reason,lead});
  const found=matches.get(companyIdentity(entry.matchName||entry.company))||[],l=found.length===1?found[0]:undefined;
  if(entry.sentAt)return result('sent',entry.followUp||'Confirmed',l);
  if(entry.opened)return {...result('opened','Review Outlook Sent Items, then confirm or reset.',l),draft:entry.opened};
  if(entry.hold)return result('held',entry.holdReason||'Existing relationship: follow the agreed next step individually.',l);
  if(!l)return result('held',found.length?'Ambiguous company match':'Not in SalesOS — check ownership and add manually.');
  const blocked=leadRestriction(s,l,now);if(blocked)return result('held',blocked,l);
  if(usedLead.has(l.id))return result('held','Another protected entry already uses this company.',l);
  if(l.stage!=='Prospecting'||(l.readiness||1)>2||history.get(l.id)?.company.conversation)return result('held','Existing engagement — follow up individually.',l);
  const pending=s.tasks.filter(t=>t.leadId===l.id&&t.status==='pending');
  if(pending.some(t=>protectedTask(t)||t.type==='deal'||t.type==='email'&&(t.dueTime||!['sequence','followup'].includes(t.origin)||!isDue(t,now)||s.activities.some(a=>a.taskId===t.id&&a.outcome==='Snoozed'))))return result('held','Existing commitment, timed, future or individual email task.',l);
  if(emails.some(a=>a.leadId===l.id))return result('held','Email recorded at this company within 30 days.',l);
  const dueEmail=pending.find(t=>t.type==='email');
  if(dueEmail&&(!dueEmail.contactId||pending.some(t=>t.type==='email'&&t!==dueEmail)))return result('held','Review existing email tasks individually.',l);
  const candidates=l.contacts.filter(c=>seniorRole(c.title)&&c.name.trim()&&(!dueEmail||c.id===dueEmail.contactId)).sort((a,b)=>roleRank(a.title)-roleRank(b.title)||a.id.localeCompare(b.id));
  let heldReason='';
  for(const c of candidates){
   const reason=check?.(l.id,c.id,'email',dueEmail);if(reason){heldReason=reason;continue}
   const preference=outlookPreferences(s).contacts?.[c.id];
   const brief=history.get(l.id)?.contacts.get(c.id)?.brief;
   if(preference?.hold||(preference?.from&&localDate(now)<preference.from)||
      (brief&&s.activities.some(a=>a.id===brief.id&&a.answerReason==='Declined to speak'))){
    heldReason='Respect the existing contact hold or declined conversation.';continue;
   }
   const route=channel(s,l,'email',c.id,dueEmail?.methodId);
   if(!route||!singleAddress(route.method.value)||/@(?:gmail|googlemail|yahoo|outlook|live|hotmail|icloud|aol|protonmail|me|btinternet)\.(?:com|co\.uk|uk|net)$/i.test(route.method.value))continue;
   const to=route.method.value;
   if(used.has(addr(to))||emails.some(a=>a.emailRecipient&&addr(a.emailRecipient)===addr(to))||emailMergeData(s).batches.some(b=>!b.closedAt&&b.rows.some(r=>r.status==='pending'&&addr(r.email)===addr(to)))){heldReason='Address already queued or recently contacted.';continue;}
   const task=pending.find(t=>t.type==='email'&&t.contactId===c.id&&(!t.methodId||t.methodId===route.method.id));
   if(pending.some(t=>t.type==='email'&&t!==task))return result('held','Another email task already exists for this company.',l);
   const probe:Task=task||{id:'email-mode-preview',leadId:l.id,contactId:c.id,methodId:route.method.id,type:'email',title:'Protected account email',description:'',dueAt:localDate(now),dueTime:'',status:'pending',origin:'email_mode',stepIndex:null,objective:'',successCriteria:'',isCommitment:false,dedupeKey:'',createdAt:now.toISOString()};
   const restriction=taskRestriction(s,probe,now,false,false);if(restriction)return result('held',restriction,l);
   if(!singleAddress(bcc))return result('held','Configure the Salesforce BCC in Settings.',l);
   const draft={leadId:l.id,contactId:c.id,methodId:route.method.id,to,bcc,subject:entry.subject,body:checkedGreeting(c.name,c.firstName)+'\n\n'+entry.body+'\n\nKind regards,',openedAt:''};
   if(!outlookLink(draft))return result('held','Review invalid draft.',l);
   used.add(addr(to));usedLead.add(l.id);return {...result('ready','',l),draft,task};
  }
  if(heldReason)return result('held',heldReason,l);
  return result('missing',dueEmail?'Check the senior contact and address on the existing email task.':'Needs an eligible senior business email.',l);
 });
}
export function openEmailModeDraft(s:State,company:string,expected:Opened,now:Date,check?:RouteCheck){
 const row=emailModeQueue(s,now,check).find(r=>key(r.entry)===companyIdentity(company));
 if(row?.status!=='ready'||!row.draft||JSON.stringify(row.draft)!==JSON.stringify(expected))throw Error('Recipient or eligibility changed; refresh the queue.');
 row.entry.opened={...row.draft,openedAt:now.toISOString()};
 return row.entry.opened;
}
export function resetEmailModeDraft(s:State,company:string){
 const row=emailModeData(s).rows.find(r=>key(r)===companyIdentity(company));
 if(!row?.opened||row.sentAt)throw Error('No open draft to reset.');
 delete row.opened;
}
export function confirmEmailModeSent(s:State,company:string,now:Date){
 const data=emailModeData(s),entry=data.rows.find(r=>key(r)===companyIdentity(company)),opened=entry?.opened;
 if(!entry||!opened||entry.sentAt)throw Error('No unconfirmed opened draft.');
 // Refresh restrictions using the live recipient, not the historical snapshot.
 const l=s.leads.find(l=>l.id===opened.leadId),route=l&&channel(s,l,'email',opened.contactId,opened.methodId);
 if(!l||!route||route.method.value!==opened.to||leadRestriction(s,l,now))throw Error('Recipient changed or is no longer eligible. Reconcile the actual send in Activity History; do not resend.');
 if(s.activities.some(a=>emailActivity(s,a)&&recent(a,now)&&(a.leadId===l.id||a.emailRecipient&&addr(a.emailRecipient)===addr(opened.to))))throw Error('An email is already recorded; do not duplicate it.');
 let t=s.tasks.find(t=>t.leadId===l.id&&t.type==='email'&&t.status==='pending'&&t.contactId===opened.contactId&&(!t.methodId||t.methodId===opened.methodId)&&!protectedTask(t)&&!t.dueTime&&['sequence','followup'].includes(t.origin)&&isDue(t,now));
 if(!t)t=core.addTask(s,l,'email','Protected account email · '+l.company,localDate(now),{origin:'email_mode',dedupeKey:'protected-email:'+key(entry),contactId:opened.contactId,methodId:opened.methodId}) as Task;
 if(!t)throw Error('Cannot record email task.');
 t.methodId=opened.methodId;
 const result=core.completeTask(s,t,{outcome:'Email sent (manually confirmed)',notes:'To: '+opened.to+'\nPrepared subject: '+opened.subject+'\nPrepared message:\n'+opened.body});
 if(result.error)throw Error(result.error);
 const a=s.activities.slice().reverse().find(a=>a.taskId===t!.id&&a.type==='Task')!;
 Object.assign(a,{contactId:opened.contactId,emailRecipient:opened.to,emailSubject:opened.subject});
 entry.sentAt=now.toISOString();entry.activityId=a.id;
 // Never move a promise or duplicate a pending call. Existing call work takes precedence.
 const existing=s.tasks.find(t=>t.leadId===l.id&&t.status==='pending'&&(['call','callback','meeting','deal'].includes(t.type)||protectedTask(t)));
 if(existing)entry.followUp='Existing next action retained · '+existing.dueAt;
 else if(data.followUpDate>localDate(now)&&l.stage==='Prospecting'&&channel(s,l,'call',opened.contactId)){
  const phone=channel(s,l,'call',opened.contactId)!;
  const call=core.addTask(s,l,'call','January follow-up · '+l.company,data.followUpDate,{origin:'email_mode',dedupeKey:'protected-email-followup:'+key(entry),contactId:opened.contactId,methodId:phone.method.id,description:'Follow up on the year-end email; no conversation or buyer commitment assumed.'});
  entry.followUp=call?'Call planned · '+data.followUpDate:'Follow-up needs manual review';
 }else entry.followUp='Follow-up needs manual review (date or phone unavailable).';
 return entry;
}
