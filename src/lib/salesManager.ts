import type {Activity,Lead,State,Task} from '../types';
import {buyerSignal,type BuyerSignalKind} from './buyerSignals';
import {dateAge,isDue,localDate,protectedTask,scheduledAt,validDate} from './intelligence/evidence';
import {contactAllowed,leadRestriction,suppressed,taskRestriction} from './intelligence/eligibility';
import {opportunityScheduleLabel,OPPORTUNITY_STALE_DAYS} from './opportunities';
import {queueClassifications,type FocusClassification} from './workQueues';

export const guidance:Record<BuyerSignalKind,[string,string]>={
 stop:['Possible contact restriction','Pause outreach. Verify who asked to stop and which channels the request covers.'],
 decline:['Possible rejection','Check the latest decision before continuing. Keep a refusal separate from a request to stop contact.'],
 bounce:['Email may have bounced','Check the delivery notice and the exact address before reusing it.'],
 wait:['Check the buyer’s timing','Confirm the requested window. If they said they would come back, leave the next move with them.'],
 referral:['Follow the referral','Check who handles FX and whether an introduction has already been sent.'],
 invitation:['Check the invitation','Verify the external attendee’s response and the current slot. An internal acceptance is insufficient.'],
 onboarding:['Check the application','Confirm the legal entity, signature and outstanding item with the owner before requesting documents.'],
 payment:['Check payment status','Verify activation and settlement internally. If the payment is still pending, identify the blocker and owner.'],
 pricing:['Check the pricing window','Establish the next payment, what remains uncovered and when the buyer decides.']
};
export const safeguards:BuyerSignalKind[]=['stop','bounce','decline','wait'];
export const sections={caution:'Check first',schedule:'Commitments',revenue:'Revenue',followup:'Next steps'};
type Section=keyof typeof sections;
type Source={at:string;label:string;text:string;contactId?:string|null};
export type Review={
 lead:Lead;section:Section;title:string;action:string;reason:string;block:string;source?:Source;excerpt?:string;
 task?:Task;commitments:Task[];opportunity:boolean;rank:number
};

function index<T extends {leadId:string|null}>(values:T[]){
 const map=new Map<string,T[]>();
 for(const row of values){
  if(!row.leadId)continue;
  const group=map.get(row.leadId);
  if(group)group.push(row);else map.set(row.leadId,[row]);
 }
 return map;
}
const responses=['Meaningful conversation','Callback requested','Meeting booked','Wrong person / not responsible','Negative nurture','Disqualified','Closed lost'];
const byDate=(a:Task,b:Task)=>a.dueAt.localeCompare(b.dueAt)||(a.dueTime||'23:59').localeCompare(b.dueTime||'23:59');
function sourceFor(history:Activity[],tasks:Task[],work:FocusClassification|undefined,now:Date){
 // Never treat imported research, sent email bodies, failed dials or seller plans as replies.
 const notes:Source[]=[];
 const completed=new Set(tasks.filter(t=>t.status==='completed'&&['meeting','deal'].includes(t.type)).map(t=>t.id));
 for(const a of history){
  if(!Number.isFinite(Date.parse(a.at))||Date.parse(a.at)>+now)continue;
  const text=[a.notes,a.followUpNotes].filter(Boolean).join('\n').trim();
  let label='';
  if(a.type==='Call'){
   if(responses.includes(a.outcome))label=a.outcome;
   else if(['Gatekeeper','Answered — No Conversation','Contact left company'].includes(a.outcome)){
    const hint=buyerSignal(text);
    if(hint&&(safeguards.includes(hint.kind)||hint.kind==='referral'))label=a.outcome;
   }
  }else if(a.type==='Note')label='Saved note';
  else if(a.type==='Task'&&a.taskId&&completed.has(a.taskId))label='Meeting or deal outcome';
  else if(a.type==='Pipeline'&&work?.bestFit==='opportunity'&&a.newStage&&['Meeting Booked','Successful Meeting','Onboarding','Account Open'].includes(a.newStage))label='Stage evidence';
  if(label)notes.push({at:a.at,label,text,contactId:a.contactId});
 }
 // The call dialog stores a named referral on the repair task, even with a blank call note.
 for(const t of tasks){
  if(t.status!=='pending'||t.type!=='research'||t.origin!=='repair'||!/^Referred to .+\. Find their details and confirm FX responsibility\.$/.test(t.description))continue;
  if(Number.isFinite(Date.parse(t.createdAt))&&Date.parse(t.createdAt)<=+now){
   notes.push({at:t.createdAt,label:'Recorded referral',text:t.description,contactId:t.contactId});
  }
 }
 if(work?.category==='opportunity'&&work.evidence?.trim()&&Number.isFinite(Date.parse(work.at))&&Date.parse(work.at)<=+now){
  notes.push({at:work.at,label:'Opportunity evidence',text:work.evidence,contactId:work.contactId});
 }
 // Later empty notes and generic activity never clear a buyer instruction.
 // Preserve caution on a different contact. Quote the actual source, never the referrer's task.
 const ordered=notes.reverse().sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const lastInteraction=ordered.find(n=>responses.includes(n.label)||n.label==='Opportunity evidence');
 const signals=ordered.map(n=>({source:n,signal:buyerSignal(n.text)})).filter(x=>x.signal);
 const stop=signals.find(x=>x.signal?.kind==='stop');
 const latest=signals[0];
 const otherCaution=signals.find(x=>x.signal&&safeguards.includes(x.signal.kind)&&
  !signals.some(y=>y.source.contactId&&y.source.contactId===x.source.contactId&&Date.parse(y.source.at)>Date.parse(x.source.at)));
 const chosen=stop||otherCaution||latest;
 return {source:chosen?.source||lastInteraction||ordered[0],signal:chosen?.signal,lastInteraction};

}
function restriction(s:State,lead:Lead,now:Date,task?:Task){
 const raw=task?taskRestriction(s,task,now,true,false):leadRestriction(s,lead,now);
 if(!raw)return '';
 if(lead.leadPool==='reserve')return 'In reserve. Verify the existing relationship before activation.';
 if(lead.crmClearance==='hold')return 'Ownership on hold. Check assignment internally.';
 if(raw.includes('Salesforce clearance'))return 'Check Salesforce ownership and record a current clearance.';
 return raw;
}
function assess(s:State,lead:Lead,now:Date,work:FocusClassification|undefined,history:Activity[],tasks:Task[]):Review|null{
 if(lead.stage==='First Trade'||['Closed Lost','Take Me Off the List','Disqualified'].includes(lead.status)||suppressed(s,lead))return null;
 const pending=tasks.filter(t=>t.status==='pending');
 const dueFirst=(a:Task,b:Task)=>Number(isDue(b,now))-Number(isDue(a,now))||byDate(a,b);
 const commitments=pending.filter(protectedTask).sort(dueFirst);
 const promise=commitments[0];
 if(lead.status!=='Active'&&!promise)return null;
 const {source,signal,lastInteraction}=sourceFor(history,tasks,work,now);
 const opportunity=work?.bestFit==='opportunity';
 const advanced=lead.stage==='Onboarding'||lead.stage==='Account Open';
 const actionable=pending.filter(t=>t.type!=='research').sort(dueFirst);
 const due=actionable.filter(t=>isDue(t,now));
 const progression=due.find(t=>t.type==='deal'||t.origin==='opportunity');
 if(!opportunity&&!advanced&&!promise&&!progression&&!signal)return null;
 const task=promise||progression||actionable[0];
 const block=restriction(s,lead,now,task);
 const unavailable=(id?:string|null)=>!!id&&!lead.contacts.some(c=>c.id===id&&contactAllowed(s,lead,c));
 const base={lead,task,source,commitments,opportunity,block,excerpt:signal?.quote};
 const review=(rank:number,section:Section,title:string,action:string,reason:string):Review=>({...base,rank,section,title,action,reason});
 const noteReview=(rank:number,section:Section,kind:BuyerSignalKind)=>
  review(rank,section,...guidance[kind],'Check the original wording before acting.');
 const future=!!task&&!isDue(task,now)&&validDate(task.dueAt)&&Number.isFinite(+scheduledAt(task));
 const routine=!!task&&['sequence','followup','contact_rotation','callback_retry'].includes(task.origin);
 if(signal&&safeguards.includes(signal.kind)){
  if(signal.kind==='stop')return noteReview(0,'caution',signal.kind);
  if(signal.kind!=='wait'||routine||!future||due.length>0){
   return noteReview(signal.kind==='wait'?4:1,'caution',signal.kind);
  }
 }
 if(unavailable(task?.contactId)||(unavailable(source?.contactId)&&signal?.kind!=='referral')){
  return review(1,'caution','Check the original contact','Verify who the evidence concerns. Do not transfer a promise to another person.','The original contact is unavailable or restricted.');
 }
 if(promise){
  const label=opportunityScheduleLabel(promise);
  const meeting=label==='Booked meeting';
  const age=dateAge(promise.dueAt,now);
  if(age===null||!Number.isFinite(+scheduledAt(promise)))return review(2,'schedule','Check the saved date','Verify the original date and time.','This commitment has an invalid schedule.');
  const overdue=age>0||!!promise.dueTime&&+scheduledAt(promise)<+now;
  const expires=dateAge(lead.crmCheckedAt,scheduledAt(promise));
  const expiryRisk=!block&&expires!==null&&expires>30;
  const reason=overdue?'The saved time has passed without a recorded outcome.':expiryRisk?'Salesforce clearance will expire before the scheduled action.':age===0?'Scheduled today.':'A future commitment is on file.';
  let action=meeting?'Verify the attendee, prepare the discussion and record the outcome afterwards.':'Check the original agreement and preserve its timing.';
  if(overdue)action=meeting?'Check whether the meeting happened and record the outcome.':'Check the latest response before rescheduling. Keep the original promise visible.';
  if(expiryRisk)action='Plan an ownership check before the slot. Keep the original date.';
  if(meeting&&signal?.kind==='invitation'&&/\b(?:cancel(?:led|ed)?|declined|postponed|rescheduled|pending|awaiting acceptance|not (?:yet )?(?:accepted|confirmed))\b/i.test(signal.quote)){
   return review(2,'schedule','Check the meeting status','Verify the buyer’s response before relying on this slot. Keep the saved date until confirmed.','The note may conflict with the scheduled meeting.');
  }
  if(future&&due.some(t=>['email','call','linkedin_connect','linkedin_message'].includes(t.type)&&!protectedTask(t))){
   return review(3,'schedule','Check a competing task','Compare the earlier outreach with the saved commitment before acting.',label+' scheduled for '+promise.dueAt+'.');
  }
  if(progression&&future&&progression.id!==promise.id)return review(3,'schedule','Preparation due before the commitment','Review the outstanding work and leave the later promise intact.','A separate progression task is due.');
  if(age>=-2||block||expiryRisk)return review(age>=0?2:age>=-2?3:7,'schedule',label,action,reason);
  return null;
 }
 const when=lastInteraction?.at||lead.lastMeaningfulAt;
 const since=when&&Number.isFinite(Date.parse(when))?dateAge(validDate(when)?when:localDate(new Date(when)),now):null;
 const quiet=since!==null&&since>=OPPORTUNITY_STALE_DAYS;
 const why=lead.leadPool==='reserve'?'A commercial signal appears on a reserve record.':!task?'No next action is scheduled.':progression?'A progression task is due.':quiet?'No newer buyer discussion recorded for '+since+' days.':'Check whether the queued action still fits.';
 if(future&&!block&&!routine)return null;
 if(advanced||opportunity&&lead.readiness===7){
  const kind=lead.stage==='Account Open'||signal?.kind==='payment'?'payment':'onboarding';
  return review(4,'revenue',...guidance[kind],why);
 }
 if(signal){
  const commercial=['onboarding','payment','pricing'].includes(signal.kind);
  return review(commercial?4:5,commercial?'revenue':'followup',...guidance[signal.kind],why);
 }
 if(lead.stage==='Meeting Booked'&&opportunity){
  return review(5,'schedule','Verify the meeting date','Confirm the attendee, date and outcome. A preparation task alone does not establish a slot.',why);
 }
 if(opportunity&&(block||!task||due.length||quiet||routine)){
  return review(5,'followup','Review the next buyer decision','Check the latest conversation and confirm one next step, owner and date.',why);
 }
 if(progression){
  return review(6,'followup','Check the outstanding action','Check whether the buyer agreed to a next step or the original request has already been fulfilled.',why);
 }
 return null;
}

// Internal review only. This is intentionally independent of call eligibility and view filters.
export function recoveryReviews(s:State,now:Date,classes=queueClassifications(s,now)):Review[]{
 const tasks=index(s.tasks),history=index(s.activities);
 const rows:Review[]=[];
 for(const lead of s.leads){
  const row=assess(s,lead,now,classes.get(lead.id),history.get(lead.id)||[],tasks.get(lead.id)||[]);
  if(row)rows.push(row);
 }
 return rows.sort((a,b)=>a.rank-b.rank||(a.task&&b.task?byDate(a.task,b.task):Number(!!a.task)-Number(!!b.task))||a.lead.company.localeCompare(b.lead.company)||a.lead.id.localeCompare(b.lead.id));
}
