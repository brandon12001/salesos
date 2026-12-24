import type {Lead,State,Task} from '../types';
import {touch,type Touch} from './bookCoverage';
import {routine} from './callLearning';
import {ukCallDate} from './callLogImport';
import {core} from './core';
import {industryForLead,industryOptions} from './industryFocus';
import {MIN_SAMPLE} from './intelligence/analytics';
import {DAY,protectedTask,validDate} from './intelligence/evidence';
import {advance,bound,conflicts,example,flagged} from './revenueIntelligence';
import {seniorRole} from './seniorRoles';

export type PathCounts={label:string;companies:number;conversations:number;bookings:number;trades:number};
type Event={at:number;day:string;dateOnly?:boolean;attempt?:Touch;routine?:boolean;contactId?:string|null;stage?:string;stop?:boolean};
const channels={call:'Call',email:'Email',linkedin:'LinkedIn'};
const none='No follow-up logged';
const shift=(day:string,n:number)=>new Date(Date.parse(day+'T00:00Z')+n*DAY).toISOString().slice(0,10);
const empty=(label:string):PathCounts=>({label,companies:0,conversations:0,bookings:0,trades:0});
const sorted=(rows:Map<string,PathCounts>)=>[...rows.values()].sort((a,b)=>b.companies-a.companies||a.label.localeCompare(b.label));
const dated=(stamp:string)=>typeof stamp==='string'&&validDate(stamp.slice(0,10))&&
 (stamp.length===10||/^T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(stamp.slice(10)));
const warm=(t:Task)=>protectedTask(t)||['opportunity','commitment','progression','callback_retry','stage'].includes(t.origin);

function add(row:PathCounts,log:Event[]){
 row.companies++;
 row.conversations+=Number(log.some(e=>['connected','positive_response','meeting_booked'].includes(e.attempt?.code||'')));
 row.bookings+=Number(log.some(e=>e.stage==='Meeting Booked'||e.attempt?.code==='meeting_booked'));
 row.trades+=Number(log.some(e=>e.stage==='First Trade'));
}
function group(rows:Map<string,PathCounts>,label:string,log:Event[]){
 const row=rows.get(label)||empty(label);
 add(row,log);
 rows.set(label,row);
}

// A commitment, response or other dated evidence can end cold outreach. It is
// never a substitute for a confirmed send, a call outcome or an actual milestone.
function history(s:State,leads:Map<string,Lead>,now:Date){
 const tasks=new Map(s.tasks.map(t=>[t.id,t]));
 const groups=new Map<string,Event[]>(),seen=new Set<string>(),completed=new Set<string>();
 function record(id:string,stamp:string,fields:Partial<Event>){
  if(!leads.has(id)||!dated(stamp))return;
  const at=Date.parse(stamp);
  if(!(at<=+now))return;
  const log=groups.get(id)||[];
  log.push({at,day:ukCallDate(new Date(at)),dateOnly:stamp.length===10,...fields});
  groups.set(id,log);
 }
 const ordered=s.activities.filter(a=>a.id&&a.leadId&&leads.has(a.leadId)&&!flagged(a)&&
  ['Call','Task','Pipeline','Status','Opportunity'].includes(a.type)&&dated(a.at))
  .map(a=>({a,at:Date.parse(a.at)})).filter(x=>x.at<=+now)
  .sort((a,b)=>a.at-b.at||a.a.id.localeCompare(b.a.id));
 for(const {a} of ordered){
  if(seen.has(a.id))continue;
  const id=a.leadId!;
  if(a.type==='Pipeline'){
   if(advance(a))record(id,a.at,{stage:a.newStage,stop:true});
   // A rollback can reveal an existing relationship but never counts as a win.
   else if(core.STAGES.indexOf(a.oldStage||'')>0)record(id,a.at,{stop:true});
  }else if(a.type==='Status'||a.type==='Opportunity'&&a.outcome==='Positive response recorded'){
   record(id,a.at,{stop:true});
  }else{
   const t=a.taskId?tasks.get(a.taskId):undefined;
   if(t&&(completed.has(t.id)||flagged(t)))continue;
   if(a.type==='Opportunity')continue;
   const attempt=touch(a,t);
   if(!attempt||a.answered!==undefined&&attempt.channel==='call'&&a.answered!==(attempt.code!=='no_answer')){
    // A bad number or conflicting call log cannot become a first cold attempt.
    if(a.type==='Call'&&t?.type==='call'&&t.status==='completed'&&t.leadId===id)record(id,a.at,{stop:true});
    continue;
   }
   if(t)completed.add(t.id);
   const code=attempt.code;
   const stop=!!t&&warm(t)||!!code&&(
    !['no_answer','gatekeeper','answered_no_conversation','wrong_person','left_company'].includes(code)||
    a.answerReason==='Declined to speak');
   record(id,a.at,{attempt,stop,routine:!!t&&routine(t),contactId:a.contactId===undefined?t?.contactId:a.contactId});
  }
  seen.add(a.id);
 }
 for(const t of tasks.values())if(t.leadId&&warm(t)&&!flagged(t))record(t.leadId,t.createdAt,{stop:true});
 for(const h of s.readinessHistory)if(h.to>=3&&h.to<=8&&typeof h.evidence==='string'&&h.evidence.trim()&&!flagged(h))record(h.leadId,h.at,{stop:true});
 for(const l of leads.values()){
  if(l.lastMeaningfulAt)record(l.id,l.lastMeaningfulAt,{stop:true});
  for(const c of l.contacts)if(c.lastMeaningfulAt)record(l.id,c.lastMeaningfulAt,{stop:true});
 }
 // Inbound interest can be logged well after it happened. A date-only response
 // on day one disqualifies the path comparison without inventing a time of day.
 type Response={leadId:string;category:string;contactId:string;at:string;observedAt:string;attested:boolean;evidence:string};
 const queue=s.meta.workQueues as {version?:number;events?:Response[]}|undefined;
 if(queue?.version===1&&Array.isArray(queue.events))for(const e of queue.events){
  if(e?.category!=='opportunity'||e.attested!==true||!e.contactId||!leads.get(e.leadId)?.contacts.some(c=>c.id===e.contactId)||
    typeof e.evidence!=='string'||!e.evidence.trim()||!validDate(e.observedAt)||!dated(e.at)||!(Date.parse(e.at)<=+now)||flagged(e))continue;
  if(e.observedAt<=ukCallDate(new Date(e.at)))record(e.leadId,e.observedAt,{stop:true});
 }
 return groups;
}

function tied(a:Event,b:Event){
 return a.at===b.at||a.day===b.day&&(a.dateOnly||b.dateOnly);
}

// Use only the first two follow-ups. The path is fixed before any outcome in
// the comparison period. Waiting for a third touch would preferentially select
// longer-running prospects, so a single or absent follow-up is a row too.
export function pathLearning(s:State,now:Date){
 const today=ukCallDate(now),start=shift(today,-180),end=shift(today,-30);
 const pool=flagged(s.meta)?[]:s.leads.filter(l=>!example(l));
 const duplicates=conflicts(pool),leads=new Map(pool.filter(l=>!duplicates.has(l.id)).map(l=>[l.id,l]));
 const paths=new Map<string,PathCounts>(),roles=new Map<string,PathCounts>(),industries=new Map<string,PathCounts>();
 const labels=new Map(industryOptions(s).map(o=>[o.id,o.label]));
 const total=empty('All first misses'),early=empty('Days 1–7'),later=empty('Days 8–30');
 let maturing=0,prior=0,unsupported=0,ambiguous=0,earlyStops=0;
 for(const [id,log] of history(s,leads,now)){
  // Only activity records carry an attempt and those were inserted in time order.
  const first=log.find(e=>e.attempt);
  if(!first||first.day<start)continue;
  if(log.some(e=>e!==first&&(e.attempt||e.stage)&&tied(e,first))){
   if(log.some(e=>e.attempt?.code==='no_answer'&&tied(e,first)))ambiguous++;
   continue;
  }
  if(first.attempt?.code!=='no_answer')continue;
  if(log.some(e=>e.stop&&(e.day<first.day||e.day===first.day&&!e.dateOnly&&e.at<=first.at))){
   prior++;continue;
  }
  if(!first.routine){unsupported++;continue}
  if(first.day>end){maturing++;continue}
  const split=shift(first.day,7),until=shift(first.day,30);
  const window=log.filter(e=>e.day>=first.day&&e.day<until);
  const week=window.filter(e=>e.day<split);
  const lead=leads.get(id)!;
  const contacts=lead.contacts.filter(c=>first.contactId&&c.id===first.contactId);
  const title=contacts.length===1?contacts[0].title?.trim():'';
  add(total,window);
  add(early,week);
  group(roles,title?seniorRole(title)||'Other title':'Unknown',window);
  group(industries,labels.get(industryForLead(s,lead))||'Unclassified',window);
  if(week.some(e=>e.stop)){earlyStops++;continue}
  const next=week.filter(e=>e!==first&&e.attempt);
  if(next.some((e,i)=>i>0&&i<=2&&tied(e,next[i-1]))){ambiguous++;continue}
  const path=next.slice(0,2).map(e=>channels[e.attempt!.channel]).join(' → ')||none;
  const outcomes=window.filter(e=>e.day>=split);
  add(later,outcomes);
  group(paths,path,outcomes);
 }
 const rows=sorted(paths);
 return {start,end,total,early,later,rows,roles:sorted(roles),industries:sorted(industries),maturing,prior,unsupported,ambiguous,earlyStops,
  duplicates:duplicates.size,minimum:MIN_SAMPLE,suggestion:comparison(rows)};
}

function comparison(rows:PathCounts[]){
 const eligible=rows.filter(r=>r.companies>=MIN_SAMPLE&&r.label!==none);
 if(eligible.length<2)return null;
 for(const [key,label] of [['trades','first trades'],['bookings','bookings'],['conversations','substantive calls']] as const){
  const [top,...others]=eligible.sort((a,b)=>b[key]/b.companies-a[key]/a.companies);
  if(top[key]<3||others.some(r=>bound(top[key],top.companies,-1)<=bound(r[key],r.companies,1)))continue;
  const second=others[0];
  return top.label+' recorded '+label+' at '+top[key]+' of '+top.companies+' companies, compared with '+
   second[key]+' of '+second.companies+' for '+second.label+'. Review the mix of buyers before testing this order on similar eligible companies.';
 }
 return null;
}
