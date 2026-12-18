import type {Activity,Lead,State,Task} from '../types';

export type CallContext={id:string;at:string;time:number;contactId:string|null;outcome:string;notes:string;followUpNotes:string;legacy:boolean};
type Bucket={calls:number;lastCall?:CallContext;conversation?:CallContext;brief?:CallContext;other?:CallContext};
type CompanyHistory={company:Bucket;contacts:Map<string,Bucket>};
export type ConversationIndex=Map<string,CompanyHistory>;
export type ConversationSummary={kind:'spoken'|'other_contact'|'unattributed'|'brief'|'other_person'|'none';label:string;at:string;detail:string;title:string};
export type ConversationView={summary:ConversationSummary;lastCall?:CallContext;lastConversation?:CallContext;companyScope:boolean};
const spokenCodes=new Set(['connected','positive_response','callback','meeting_booked','negative_nurture','disqualified','closed_lost','optout']);
const spokenOutcomes=new Set(['Meaningful conversation','Positive response — interested','Callback requested','Meeting booked','Negative nurture','Disqualified','Closed lost','Take Me Off the List']);
const otherCodes=new Set(['gatekeeper','wrong_person']);
const otherOutcomes=new Set(['Gatekeeper','Wrong person / not responsible']);
const bucket=():Bucket=>({calls:0});
const later=(a:CallContext|undefined,b:CallContext)=>!a||b.time>a.time?b:a;
function kind(a:Activity){
 const code=a.callOutcome?.trim();
 if(code)return spokenCodes.has(code)?'spoken':code==='answered_no_conversation'?'brief':otherCodes.has(code)?'other':'attempt';
 return spokenOutcomes.has(a.outcome)?'spoken':a.outcome==='Answered — No Conversation'?'brief':otherOutcomes.has(a.outcome)?'other':'attempt';
}
// One pass over saved outcomes. Duration/imported call history, research, readiness,
// task titles and free-text notes never establish a conversation with a person.
export function conversationIndex(s:State,now:Date):ConversationIndex{
 const out:ConversationIndex=new Map(),leads=new Map(s.leads.map(l=>[l.id,l])),tasks=new Map(s.tasks.map(t=>[t.id,t]));
 for(const l of s.leads)out.set(l.id,{company:bucket(),contacts:new Map(l.contacts.map(c=>[c.id,bucket()]))});
 for(const a of s.activities){
  if(a.type!=='Call'||!a.leadId)continue;
  const time=Date.parse(a.at),l=leads.get(a.leadId),h=out.get(a.leadId);if(!l||!h||!Number.isFinite(time)||time>+now)continue;
  const t=a.taskId?tasks.get(a.taskId):null,assigned=a.contactId===undefined&&t?.leadId===l.id?t.contactId:a.contactId;
  const contactId=assigned&&h.contacts.has(assigned)?assigned:null;
  const entry:CallContext={id:a.id,at:a.at,time,contactId,outcome:a.outcome||'Outcome not recorded',notes:a.notes||'',followUpNotes:a.followUpNotes||'',legacy:false};
  const outcome=kind(a),targets=[h.company,...(contactId?[h.contacts.get(contactId)!]:[])];
  for(const b of targets){b.calls++;b.lastCall=later(b.lastCall,entry);if(outcome==='spoken')b.conversation=later(b.conversation,entry);if(outcome==='brief')b.brief=later(b.brief,entry);if(outcome==='other')b.other=later(b.other,entry)}
 }
 // Preserve explicit legacy conversation dates without guessing the person from
 // the company's current primary contact. Prefer detailed outcomes when present.
 for(const l of s.leads){const h=out.get(l.id)!;
  for(const c of l.contacts){const b=h.contacts.get(c.id)!,time=Date.parse(c.lastMeaningfulAt||'');if(!b.conversation&&Number.isFinite(time)&&time<=+now){const e:CallContext={id:'legacy-contact:'+c.id,at:c.lastMeaningfulAt!,time,contactId:c.id,outcome:'Conversation date recorded; detailed call log unavailable',notes:'',followUpNotes:'',legacy:true};b.conversation=e;h.company.conversation=later(h.company.conversation,e)}}
  const time=Date.parse(l.lastMeaningfulAt||'');if(!h.company.conversation&&Number.isFinite(time)&&time<=+now)h.company.conversation={id:'legacy-company:'+l.id,at:l.lastMeaningfulAt,time,contactId:null,outcome:'Company conversation date recorded; contact not recorded',notes:'',followUpNotes:'',legacy:true};
 }
 return out;
}
export function conversationView(index:ConversationIndex,l:Lead,contactId?:string|null):ConversationView{
 const h=index.get(l.id)||{company:bucket(),contacts:new Map<string,Bucket>()},b=contactId?h.contacts.get(contactId)||bucket():h.company;
 const person=contactId?l.contacts.find(c=>c.id===contactId)?.name||'this contact':'this company',spoken=b.conversation,company=h.company.conversation;
 let summary:ConversationSummary;
 if(spoken)summary={kind:'spoken',label:'Spoken before',at:spoken.at,detail:contactId?'With this contact':'At this company',title:`A conversation with ${person} is recorded. ${spoken.outcome}.`};
 else if(contactId&&company){const other=l.contacts.find(c=>c.id===company.contactId)?.name;summary={kind:other?'other_contact':'unattributed',label:other?'Another contact spoken to':'Company conversation recorded',at:company.at,detail:other||'Contact not recorded',title:`No conversation is logged with ${person}. ${other?'The recorded conversation was with '+other:'The earlier record does not identify the contact'}.`}}
 else if(b.brief)summary={kind:'brief',label:'Answered · no conversation',at:b.brief.at,detail:'A conversation has not been recorded',title:`${person}: answered without a recorded conversation.`};
 else if(b.other)summary={kind:'other_person',label:'Gatekeeper / other person reached',at:b.other.at,detail:'No conversation logged with this contact',title:`${person}: ${b.other.outcome}. This does not confirm a conversation with the named contact.`};
 else summary={kind:'none',label:'No conversation logged',at:'',detail:b.calls?`${b.calls} logged call${b.calls===1?'':'s'}`:'No logged calls',title:`No conversation with ${person} is recorded in SalesOS. Calls outside this history may not be represented.`};
 return {summary,lastCall:b.lastCall||h.company.lastCall,lastConversation:spoken||company,companyScope:!!contactId&&!b.lastCall&&!!h.company.lastCall};
}

// Display existing generic call tasks from recorded outcomes, not sequence stage.
// Preserve stored titles/history, custom buyer objectives, repairs and promises.
const genericCalls=new Set(['friday call','promised follow-up','first discovery call','follow-up call','second call - try a different time','final call in this sequence','retry contact - vary call time','try a different calling time','call the finance decision-maker']);
const recordedOutcomes:Record<string,string>={no_answer:'No answer',connected:'Meaningful conversation',positive_response:'Positive response — interested',callback:'Callback requested',meeting_booked:'Meeting booked',answered_no_conversation:'Answered — No Conversation',gatekeeper:'Gatekeeper',wrong_person:'Wrong person / not responsible',bad_number:'Bad or invalid number',left_company:'Contact left company',negative_nurture:'Negative nurture',disqualified:'Disqualified',closed_lost:'Closed lost',optout:'Take Me Off the List'};
export function callTaskTitle(task:Task,view:ConversationView|undefined,preferred=task.title,recorded?:Activity):string{
 if(!['call','callback'].includes(task.type))return preferred;
 const key=preferred.split(/\s*·\s*/)[0].trim().toLowerCase().replace(/[‐‑‒—–−]/g,'-');
 if(!genericCalls.has(key))return preferred;
 if(task.status!=='pending'){
  if(task.status==='completed'){
   if(recorded?.type!=='Call'||recorded.taskId!==task.id||recorded.leadId!==task.leadId)return 'Completed call task';
   const label=task.type==='callback'?'Recorded callback':'Recorded call',outcome=recorded.callOutcome?.trim()?recordedOutcomes[recorded.callOutcome.trim()]||'':recorded.outcome.trim();
   return label+(outcome?' — '+outcome:'');
  }
  return task.status==='cancelled'?'Cancelled call task':'Viewed call task';
 }
 if(!view)return 'Call attempt';
 if(task.isCommitment||task.type==='callback')return 'Promised callback';
 if(view.summary.kind==='spoken')return 'Continue conversation';
 if(view.summary.kind==='unattributed')return 'Call — previous contact unclear';
 return view.lastCall&&!view.companyScope?'Retry call — not yet spoken':'First call attempt';
}
