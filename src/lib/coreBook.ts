import type {Lead,State,Task} from '../types';
import {bookCoverage,type LeadCoverage} from './bookCoverage';
import {bookQuality,type BookQuality} from './bookQuality';
import {queueClassifications} from './workQueues';
import {recoveryHold,recoveryReviews,type Review} from './salesManager';
import {isDue,protectedTask} from './intelligence/evidence';
import {contactAllowed,usableMethod} from './intelligence/eligibility';
import {contactFor,phoneMethodFor} from './helpers';
import {core} from './core';

import {adaptivePlan} from './adaptivePlan';
import type {Policy} from './outreach';
export const BOOK_TARGET=500;
export type BookRow={
 lead:Lead; quality:BookQuality; review?:Review; week?:LeadCoverage;
 member:boolean; candidate:boolean; next?:Task; promise?:Task; blocked:string;
 missing:string[]; touched:number; duePromise:boolean; priority:number; why:string
};
const byDate=(a:Task,b:Task)=>a.dueAt.localeCompare(b.dueAt)||(a.dueTime||'23:59').localeCompare(b.dueTime||'23:59');
const laterStages=['Successful Meeting','Onboarding','Account Open'];
function restriction(q:BookQuality,r?:Review){
 if(q.suppressed||q.status!=='Active')return q.reason;
 if(q.crm==='hold')return 'Ownership on hold';
 if(q.duplicate)return 'Check possible duplicate';
 if(q.excluded)return q.reason;
 if(q.reserve)return 'In reserve';
 if(q.crm!=='cleared')return q.crm==='expired'?'Refresh ownership check':'Verify ownership';
 if(r?.section==='caution'||r?.title==='Check the meeting status')return r.title;
 if(r?.block)return r.block;
 return '';
}
export function coreBook(s:State,now:Date,classes=queueClassifications(s,now),reviews=recoveryReviews(s,now,classes),policy?:Policy){
 const coverage=bookCoverage(s,now),quality=bookQuality(s,now,classes);
 const plan=adaptivePlan(s,now,policy?.feed.rows,quality,classes,coverage);
 const alerts=new Map(reviews.map(r=>[r.lead.id,r]));
 const pending=new Map<string,Task[]>();
 for(const task of s.tasks){
  if(task.status!=='pending'||!task.leadId)continue;
  const list=pending.get(task.leadId);
  if(list)list.push(task);else pending.set(task.leadId,[task]);
 }
 const rows:BookRow[]=s.leads.map(lead=>{
  const q=quality.get(lead.id)!,review=alerts.get(lead.id);
  const week=coverage.current.byLead.get(lead.id);
  const touched=Number(!!week?.call)+Number(!!week?.email)+Number(!!week?.linkedin);
  const missing=[!q.phone?'Phone':'',!q.email?'Email':'',!q.linkedin?'LinkedIn':''].filter(Boolean);
  const tasks=(pending.get(lead.id)||[]).sort((a,b)=>Number(isDue(b,now))-Number(isDue(a,now))||byDate(a,b));
  const promise=tasks.find(protectedTask),duePromise=!!promise&&isDue(promise,now);
  const next=promise||tasks.find(t=>t.type!=='research');
  const research=policy&&!policy.unavailable?policy.research(lead.id):'';
  const blocked=restriction(q,review)||research;
  // Selection is based on the company. Availability and channel gaps are separate.
  const candidate=!research&&!q.excluded&&!q.duplicate&&q.crm!=='hold'&&q.rank<=4;
  const priority=duePromise?0:review?.section==='caution'?1:
    laterStages.includes(lead.stage)||review?.section==='revenue'?2:
    review?.opportunity||review?.section==='followup'?3:promise?4:
    !blocked&&!touched?5:!blocked&&touched<3?6:blocked?7:8;
  const why=duePromise?'Commitment due':review?.title||blocked||
   (promise?'Future commitment':!touched?'No touch this week':touched===3?'All three logged':'Partial coverage');
  return {lead,quality:q,review,week,member:false,candidate,next,promise,blocked,missing,touched,duePromise,priority,why};
 });
 const qualityOrder=(a:BookRow,b:BookRow)=>a.quality.rank-b.quality.rank||
  (plan.byLead.get(b.lead.id)?.score??0)-(plan.byLead.get(a.lead.id)?.score??0)||
  Number(b.quality.hedging)-Number(a.quality.hedging)||
  Number(b.quality.confirmedFX)-Number(a.quality.confirmedFX)||
  Number(b.quality.companyNumber)-Number(a.quality.companyNumber)||
  a.lead.company.localeCompare(b.lead.company)||a.lead.id.localeCompare(b.lead.id);
 const coreRows=rows.filter(r=>r.candidate&&!r.quality.reserve).sort(qualityOrder).slice(0,BOOK_TARGET);
 for(const row of coreRows)row.member=true;
 rows.sort((a,b)=>a.priority-b.priority||
  (a.duePromise&&b.duePromise?byDate(a.promise!,b.promise!):0)||
  Number(b.member)-Number(a.member)||qualityOrder(a,b));
 const members=rows.filter(r=>r.member);
 const channels={
  calls:members.filter(r=>r.week?.call).length,
  emails:members.filter(r=>r.week?.email).length,
  linkedin:members.filter(r=>r.week?.linkedin).length
 };
 const invites=new Set<string>();
 for(const task of s.tasks)if(task.type==='linkedin_connect'&&task.status==='completed'&&task.contactId)
  invites.add(task.leadId+'|'+task.contactId);
 return {rows,plan,policy,byLead:new Map(rows.map(r=>[r.lead.id,r])),members,coverage,channels,invites,
  covered:members.filter(r=>r.touched>0).length,allThree:members.filter(r=>r.touched===3).length,
  missingTouches:members.reduce((n,r)=>n+3-r.touched,0),
  ready:members.filter(r=>!r.blocked&&!r.missing.length).length,
  due:rows.filter(r=>r.duePromise),reviews};
}
export type CoreBook=ReturnType<typeof coreBook>;
function channelDone(row:BookRow,task:Task){
 if(task.type==='call'||task.type==='callback')return !!row.week?.call;
 if(task.type==='email')return !!row.week?.email;
 if(task.type.startsWith('linkedin'))return !!row.week?.linkedin;
 return false;
}
function permittedRoute(s:State,book:CoreBook,row:BookRow,t:Task){
 if(!['call','callback','email','linkedin_message','linkedin_connect'].includes(t.type))return true;
 const c=contactFor(row.lead,t);
 if(!c||!contactAllowed(s,row.lead,c))return false;
 if(t.type==='call'||t.type==='callback'){
  const m=phoneMethodFor(c,t);
  return !!m&&!m.doNotCall&&usableMethod(m)&&(!t.methodId||m.id===t.methodId);
 }
 if(t.type==='linkedin_connect'&&(c.linkedinConnected||book.invites.has(row.lead.id+'|'+c.id)))return false;
 if(t.type==='linkedin_message'&&!c.linkedinConnected)return false;
 const kind=t.type==='email'?'email':'linkedin';
 const m=t.methodId?c.methods.find(v=>v.id===t.methodId&&v.kind===kind):core.bestMethod(c,kind);
 return !!m&&!m.doNotCall&&usableMethod(m);
}

// Only narrow and re-order the already eligible Focus list. Do not make tasks,
// move dates, start outreach, or expand the user's channel and industry scope.
export function coreOrder<T>(s:State,book:CoreBook,items:T[],get:(value:T)=>Task){
 const score=(item:T)=>{
  const t=get(item),r=book.byLead.get(t.leadId||'');
  if(!r||r.quality.reserve||r.quality.crm!=='cleared'||r.quality.duplicate||
     r.quality.suppressed||book.policy?.task(t)||recoveryHold(r.review,t)||
     (r.review?.title==='Check the meeting status'&&t.type!=='meeting'&&t.type!=='deal')||
     !permittedRoute(s,book,r,t))return -1;
  // Focus has already verified this exact task. A cold-only exclusion must
  // never remove a permitted callback from a nurture or small business record.
  if(protectedTask(t))return 0;
  if(r.blocked)return -1;
  if(r.promise&&['call','email','linkedin_connect','linkedin_message'].includes(t.type))return -1;
  if(t.origin==='callback_retry'||t.origin==='opportunity'||t.type==='deal'||laterStages.includes(r.lead.stage))return 1;
  if(!r.member)return -1;
  if(r.quality.rank===1)return 2;
  if(t.origin==='contact_rotation')return 3;
  if(!r.touched)return 4;
  return channelDone(r,t)?6:5;
 };
 return items.map((item,index)=>({item,index,score:score(item)})).filter(x=>x.score>=0)
  .sort((a,b)=>a.score-b.score||(a.score>=4?book.byLead.get(get(a.item).leadId!)!.quality.rank-book.byLead.get(get(b.item).leadId!)!.quality.rank:0)||a.index-b.index)
  .map(x=>x.item);
}
