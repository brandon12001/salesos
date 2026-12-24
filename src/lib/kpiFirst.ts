import type {Lead,State,Task} from '../types';
import type {RouteCheck} from './outreach';
import {core} from './core';
import {contactFor,phoneMethodFor} from './helpers';
import {taskRestriction} from './intelligence/eligibility';
import {isDue,localDate,protectedTask} from './intelligence/evidence';
import {filteredIndustryTasks,industryFocusConfig,industryForLead} from './industryFocus';
import {minuteKpi} from './callLogImport';

export const DAILY_KPI_MINUTES_TARGET=100;
export const CALL_SUPPLY_FLOOR=120;
export const RESERVE_REFILL_BATCH=25;

// A call is counted once after the outbound attempt is actually logged.
// Copying the number, viewing a task or editing a previous activity is not a dial.
export function outboundCallsToday(s:State,now:Date){return minuteKpi(s,now).calls;}
// An explicit manual choice takes precedence over the older timed queue gate.
// Minute totals remain independent in callLogImport; this is a view preference only.
export function setColdCallMode(s:State,enabled:boolean){
 s.settings.coldCallMode=enabled?1:0;
 s.settings.kpiFirstMode=0;
}
export function kpiFirstEnabled(s:State){return s.settings.kpiFirstMode===1}
export function callKpi(s:State,now:Date){
 const value=minuteKpi(s,now),target=DAILY_KPI_MINUTES_TARGET;
 const enabled=kpiFirstEnabled(s),remainingSeconds=Math.max(0,target*60-value.totalSeconds);
 return {enabled,calls:value.calls,target,minutes:value.totalMinutes,remainingSeconds,remainingMinutes:remainingSeconds/60,dialsForMinutes:Math.ceil(remainingSeconds/60),active:enabled&&remainingSeconds>0,complete:remainingSeconds===0};
}
export function restrictedRoutineEmail(s:State,t:Task,now:Date){
 return t.type==='email'&&!protectedTask(t)&&callKpi(s,now).active;
}
// Keep the saved origin and commitment flags. A route-only probe treats a
// promised callback as new outreach and can incorrectly count it as blocked.
export function callRouteAllowed(s:State,t:Task,check?:RouteCheck){
 if(!check||!t.leadId)return true;
 const contact=contactFor(core.getLead(s,t.leadId),t);
 return !!contact&&!!phoneMethodFor(contact,t)&&!check(t.leadId,contact.id,t.type,t);
}
export function callableDueTasks(s:State,now:Date,check?:RouteCheck){
 return filteredIndustryTasks(s,s.tasks.filter(t=>['call','callback'].includes(t.type)&&isDue(t,now))).filter(t=>core.isEligibleTask(s,t)&&!taskRestriction(s,t,now,false,s.settings.intelligenceMode===1)&&callRouteAllowed(s,t,check));
}

// Preview the sequence that activateReserve will actually start. A generic
// channel search may choose a different person from the sequence's primary.
type AssignedCall={contactId:string;methodId:string};
function previewStep(s:State,lead:Lead,now:Date,check?:RouteCheck,assigned?:AssignedCall,immediate=false){
 if(lead.leadPool!=='reserve'||s.tasks.some(t=>t.leadId===lead.id&&t.status==='pending'))return null;
 const active:Lead={...lead,leadPool:'active'};
 const preview:State={...s,leads:[active],tasks:[]};
 const task:Task|null=core.createSequenceStep(preview,active,0,localDate(now));
 if(!task||task.origin!=='sequence'||!task.methodId||!task.contactId)return null;
 if(assigned){
  if(task.type!=='call')return null;
  task.contactId=assigned.contactId;task.methodId=assigned.methodId;
 }
 if(immediate&&task.type!=='call')return null;
 if(!core.isEligibleTask(preview,task)||taskRestriction(preview,task,now,!immediate,immediate&&s.settings.intelligenceMode===1))return null;
 if(check?.(lead.id,task.contactId,task.type,task))return null;
 return task;
}
export function reserveStepAllowed(s:State,lead:Lead,now:Date,check?:RouteCheck,assigned?:AssignedCall){
 return !!previewStep(s,lead,now,check,assigned);
}
export function readyReserveCall(s:State,lead:Lead,now:Date,check?:RouteCheck){
 return previewStep(s,lead,now,check,undefined,true);
}
export function reserveCallCandidates(s:State,now:Date,minimum=s.settings.reserveMinScore??60,check?:RouteCheck){
 if(s.settings.callableTopUp===1||!callKpi(s,now).active)return [];
 const focus=industryFocusConfig(s);
 return (core.reserveRank(s) as Lead[]).filter(l=>
  (!focus.enabled||industryForLead(s,l)===focus.category)&&!core.reserveEligibility(s,l,minimum)&&core.commercialAutoEligible(s,l)&&readyReserveCall(s,l,now,check));
}
export type CallRefill={activated:number;skipped:number;names:string[];available:number;remainingReserve:number};
export function reserveActivationSlots(s:State){
 const cap=Math.min(2000,Math.max(1,s.settings.reserveActiveCap??150));
 const active=s.leads.filter(l=>l.leadPool!=='reserve'&&l.status==='Active'&&l.stage!=='First Trade').length;
 return Math.max(0,cap-active);
}
// Only qualified, callable, recent-Salesforce-cleared leads can be activated.
// Supply replenishment stops when the 100-minute target is met; there is no dial-count gate.
// This is bounded and invoked only on a confirmed outbound outcome or explicit
// operator click. Do not refill for screen visits, settings or research edits.
export function replenishCallSupply(s:State,now:Date,explicit=false,check?:RouteCheck):CallRefill{
 const available=callableDueTasks(s,now,check).length;
 if(s.settings.callableTopUp===1)return {activated:0,skipped:0,names:[],available,remainingReserve:0};
 const candidates=reserveCallCandidates(s,now,undefined,check);
 const remainingReserve=candidates.length;
 const minutesLeft=Math.ceil(callKpi(s,now).remainingMinutes);
 const floor=Math.min(CALL_SUPPLY_FLOOR,minutesLeft+15);
 const needed=Math.max(0,floor-available);
 const slots=reserveActivationSlots(s);
 const amount=Math.min(RESERVE_REFILL_BATCH,candidates.length,slots,explicit?Math.max(needed,1):needed);
 if(!amount)return {activated:0,skipped:0,names:[],available,remainingReserve};
 const result=core.activateReserve(s,candidates.slice(0,amount).map(l=>l.id),{minScore:s.settings.reserveMinScore??60}) as {activated:number;skipped:number;names:string[]};
 return {...result,available,remainingReserve};
}
