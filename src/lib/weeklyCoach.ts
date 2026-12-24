import type {Activity,Lead,State,Task} from '../types';
import {touch} from './bookCoverage';
import {validFxPair} from './bookQuality';
import {buyerSignals} from './buyerSignals';
import {ukCallDate} from './callLogImport';
import {contactAllowed} from './intelligence/eligibility';
import {commercialFor,DAY,protectedTask,validDate} from './intelligence/evidence';
import {conflicts,example,flagged} from './revenueIntelligence';

const drills={
 notes:{label:'No call note',title:'Capture the buyer’s words',question:'What did the buyer actually agree to, if anything?',practice:'After the next conversation, write one sentence using their words.'},
 next:{label:'No new dated commitment',title:'Agree the next step',question:'If a follow-up would help, what day works for you?',practice:'Record who will do what and when. Leave the date open if they don’t agree one.'},
 authority:{label:'FX decision-maker unclear',title:'Find who decides',question:'Who signs off a change of FX provider?',practice:'Listen for who can approve a switch, even if someone else books the trades.'},
 flow:{label:'Currency flow unclear',title:'Trace one payment',question:'Which currency do you buy or sell for that payment?',practice:'Capture the currency and direction before asking about volume.'},
 timing:{label:'Payment timing unclear',title:'Pin down the next conversion',question:'When do you next need a rate for that payment?',practice:'Capture the decision window separately from the payment date.'}
};
type Gap=keyof typeof drills;
type Sample={id:string;company:string;day:string;outcome:string;text:string;checked:Gap[];gaps:Gap[];pricing:boolean};
type Call={lead:Lead;activity:Activity;day:string;contactId:string;code:string};
const outcomes:Record<string,string>={connected:'Conversation',positive_response:'Interested',callback:'Callback requested',meeting_booked:'Meeting booked'};
const notes=(a:Activity)=>[a.notes,a.followUpNotes].filter(Boolean).join('\n').trim();

// A generated progression task or an unrelated colleague’s callback cannot
// stand in for a dated commitment. A meeting can be held at company level.
function scheduled(call:Call,t:Task,now:Date){
 if(t.id===call.activity.taskId||!protectedTask(t)||!['pending','completed'].includes(t.status)||
    !validDate(t.dueAt)||t.dueAt<call.day||flagged(t))return false;
 if(t.contactId!==call.contactId&&(t.contactId||!(t.type==='meeting'||t.type==='deal')))return false;
 if(t.dueTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime))return false;
 const created=Date.parse(t.createdAt);
 return created>=Date.parse(call.activity.at)&&created<=+now;
}

// Word matches only suppress a practice prompt. None confirm a buyer fact,
// establish agreement, alter a task or count as progress.
function timingClue(state:State,lead:Lead,text:string,now:Date){
 const saved=lead.fx.paymentTiming?.trim();
 if(saved&&(!lead.fx.updatedAt||Date.parse(lead.fx.updatedAt)<=+now)&&
    !/^(?:unknown|unconfirmed|not (?:known|recorded)|tbd|n\/a|\?)$/i.test(saved))return true;
 const fact=commercialFor(state,lead).timing;
 if(fact.status==='confirmed'&&Date.parse(fact.at)<=+now&&(!fact.observedAt||fact.observedAt<=ukCallDate(now)))return true;
 if(/\b(?:weekly|monthly|quarterly|annually|every (?:week|month|quarter))\b/i.test(text))return true;
 return /\b(?:pay(?:ment|ing)?|buy|sell|convert|conversion|invoice|settlement|rate|trade)s?\b[^.!?\n]{0,45}\b(?:tomorrow|today|next (?:week|month|quarter)|month end|q[1-4]|\d{1,2}[\/-]\d{1,2}|(?:mon|tue|wed|thu|fri|satur|sun)\w*day|jan\w*|feb\w*|mar(?:ch)?|apr(?:il)?|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\b/i.test(text);
}
function review(state:State,call:Call,tasks:Task[],now:Date):Sample|null{
 const {activity:a,lead,day,code}=call,text=notes(a);
 const signals=new Set(Array.from(buyerSignals(text),s=>s.kind));
 if(signals.has('stop')||signals.has('decline')||signals.has('bounce')||signals.has('wait'))return null;
 const checked:Gap[]=['notes','next'],gaps:Gap[]=[];
 if(!text)gaps.push('notes');
 if(!tasks.some(t=>scheduled(call,t,now)))gaps.push('next');
 // Discovery is not expected on a short callback request, booked meeting,
 // handover or late-stage servicing conversation.
 if(text&&['connected','positive_response'].includes(code)&&['Prospecting','Discovery Complete'].includes(lead.stage)&&
    !signals.has('referral')&&!signals.has('invitation')&&!signals.has('onboarding')){
  checked.push('authority','flow');
  if(a.roleAtCall!=='decision_maker'&&!/\b(?:decision[ -]?maker|signs? off|approves?|decides?|(?:manag|handl)es? (?:the )?(?:fx|currency|payments))\b/i.test(text))gaps.push('authority');
  const fx=lead.fx,known=!fx.updatedAt||Date.parse(fx.updatedAt)<=+now;
  const flow=known&&fx.flows.some(f=>f.confidence==='confirmed'&&validFxPair(f.pair)&&['buy','sell'].includes(f.direction));
  const words=/\b(?:buy|buys|buying|sell|sells|selling|pay|pays|paid|paying|receives?|receipts?|convert|converts|payments?)\b/i;
  const currency=/[€$¥₹]|\b(?:euros?|dollars?|yen|yuan)\b/i.test(text)||
   text.match(/\b[A-Z]{3}\b/gi)?.some(code=>validFxPair(code+'/GBP'));
  if(!flow&&!(words.test(text)&&currency))gaps.push('flow');
  else {
   checked.push('timing');
   if(!timingClue(state,lead,text,now))gaps.push('timing');
  }
 }
 return {id:a.id,company:lead.company,day,outcome:outcomes[code],text,checked,gaps,pricing:signals.has('pricing')};
}

// Latest qualifying outcome per company, even if a later call went unanswered.
// London calendar dates include today and can span a clock change.
export function weeklyCoach(state:State,now:Date,days:7|30=7){
 const today=ukCallDate(now),start=new Date(Date.parse(today+'T00:00Z')-(days-1)*DAY).toISOString().slice(0,10);
 const leads=flagged(state.meta)?[]:state.leads.filter(l=>!example(l));
 const duplicates=conflicts(leads),byId=new Map(leads.map(l=>[l.id,l]));
 const tasks=new Map(state.tasks.map(t=>[t.id,t])),plans=new Map<string,Task[]>();
 for(const t of state.tasks){
  if(!t.leadId||!protectedTask(t))continue;
  const list=plans.get(t.leadId)||[];
  list.push(t);plans.set(t.leadId,list);
 }
 const recent=state.activities.filter(a=>a.id&&a.leadId&&byId.has(a.leadId)&&!flagged(a)&&
  (a.type==='Call'||a.type==='Note'||a.type==='Opportunity')&&typeof a.at==='string'&&validDate(a.at.slice(0,10))&&
  Date.parse(a.at)<=+now&&Date.parse(a.at)>=+now-(days+1)*DAY)
  .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.id.localeCompare(b.id));
 const seen=new Set<string>(),used=new Set<string>(),done=new Set<string>(),samples:Sample[]=[];
 for(const a of recent){
  const lead=byId.get(a.leadId!)!;
  if(done.has(lead.id)||duplicates.has(lead.id)||lead.status!=='Active'||lead.leadPool==='reserve'||
     lead.stage==='First Trade'||lead.crmClearance==='hold'||seen.has(a.id))continue;
  const day=ukCallDate(new Date(a.at));
  if(day<start)continue;
  if(a.type!=='Call'){
   // A newer caution can exclude an example, never count as a conversation.
   if(Array.from(buyerSignals(notes(a))).some(s=>['stop','decline','bounce','wait'].includes(s.kind)))done.add(lead.id);
   continue;
  }
  const t=a.taskId?tasks.get(a.taskId):undefined;
  if(t&&(used.has(t.id)||flagged(t)))continue;
  const code=touch(a,t)?.code;
  if(!code)continue;
  seen.add(a.id);if(t)used.add(t.id);
  if(['negative_nurture','disqualified','closed_lost','optout'].includes(code)||a.answerReason==='Declined to speak'){
   done.add(lead.id);continue;
  }
  if(!Object.hasOwn(outcomes,code)||a.answered===false)continue;
  done.add(lead.id);
  const contactId=a.contactId===undefined?t?.contactId:a.contactId;
  const people=lead.contacts.filter(c=>c.id===contactId);
  if(!contactId||people.length!==1||!contactAllowed(state,lead,people[0]))continue;
  const sample=review(state,{activity:a,lead,day,contactId,code},plans.get(lead.id)||[],now);
  if(sample)samples.push(sample);
 }
 const counts=(Object.keys(drills) as Gap[]).map(key=>({key,label:drills[key].label,checked:samples.filter(s=>s.checked.includes(key)).length,count:samples.filter(s=>s.gaps.includes(key)).length}));
 const top=counts.filter(c=>c.count>0).sort((a,b)=>b.count-a.count)[0];
 const matches=top?samples.filter(s=>s.gaps.includes(top.key)):[];
 const drill=top?{...top,...drills[top.key]}:null;
 if(drill?.key==='next'&&matches.filter(s=>s.pricing).length>matches.length/2){
  drill.title='Put a date on the comparison';
  drill.question='When would you like to compare rates on the next payment?';
 }
 const examples=(top?matches:samples).slice(0,3);
 // Keep one written note available to review, even when most calls lack one.
 if(!examples.some(s=>s.text)){
  const written=samples.find(s=>s.text);
  if(written)examples.splice(2,1,written);
 }
 return {start,today,companies:samples.length,counts,drill,examples};
}
