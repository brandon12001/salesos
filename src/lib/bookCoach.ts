import type {Lead,State,Task} from '../types';
import {core} from './core';
import {validFxPair} from './bookQuality';
import {buyerSignal,type BuyerSignalKind} from './buyerSignals';
import {conversationIndex} from './conversationHistory';
import {channel,contactAllowed,leadRestriction,suppressed,taskRestriction} from './intelligence/eligibility';
import {isDue,localDate,protectedTask,scheduledAt,validDate} from './intelligence/evidence';
import {opportunityPlan,opportunityScheduleLabel} from './opportunities';
import {researchBrief} from './researchBrief';
import type {Review} from './salesManager';

type Advice={objective:string;question:string};
const advice=(objective:string,question:string):Advice=>({objective,question});
const checks:Record<BuyerSignalKind,Advice>={
 stop:advice('Keep the disputed route on hold.','Who asked to stop and which channels does that cover?'),
 decline:advice('Respect the last decision.','Was the FX review declined outright or deferred to a specific window?'),
 bounce:advice('Check the failed delivery before reusing the address.','Which address failed on the FX thread?'),
 wait:advice('Protect the buyer’s timing.','Did they give a review window or say they would come back?'),
 referral:advice('Verify the handover before repeating an introduction.','Who controls FX and has the introduction already happened?'),
 invitation:advice('Verify the meeting before counting it as booked.','Did an external attendee accept the latest slot?'),
 onboarding:advice('Identify the outstanding onboarding step.','Which application item is still open and who owns it?'),
 payment:advice('Check first use with the account owner.','Is there a settlement reference or a payment blocker?'),
 pricing:advice('Identify the next pricing decision.','Which payment could be compared before the rate is locked?')
};
export const coachCheck=(kind:BuyerSignalKind)=>checks[kind].question;
const taskNames:Record<Task['type'],string>={
 call:'Call',callback:'Callback',meeting:'Meeting',email:'Email',deal:'Deal review',
 linkedin_connect:'LinkedIn connection',linkedin_message:'LinkedIn message',
 research:'Research',review:'Review',leadgen:'Prospecting',manual:'Manual review'
};
function taskLabel(t:Task){
 if(opportunityScheduleLabel(t)==='Booked meeting')return 'Meeting';
 return Object.hasOwn(taskNames,t.type)?taskNames[t.type]:'Review';
}
function slot(t:Task){
 if(!validDate(t.dueAt)||t.dueTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime))return 'Check date';
 return [t.dueAt,t.dueTime].filter(Boolean).join(' ');
}

function discovery(state:State,lead:Lead,signal?:BuyerSignalKind){
 const fx=lead.fx;
 const flow=fx.flows.find(f=>f.confidence==='confirmed'&&Number.isFinite(f.amount)&&f.amount>0&&validFxPair(f.pair));
 const pair=flow?.pair.toUpperCase().replace(/\s/g,'');
 if(signal==='pricing')return advice('Agree a like-for-like comparison.','Which payment could we price alongside your current provider?');
 const {hedge,currencies}=researchBrief(state,lead);
 if(hedge.discovery&&hedge.record?.status==='no')return advice('Resolve conflicting evidence on cover.','How do you currently manage exchange rate changes?');
 if(flow&&(flow.addressablePct==null||String(flow.addressablePct).trim()==='')){
  return advice('Separate total volume from what actually converts.','How much of the '+pair+' flow still needs converting after matching receipts and costs?');
 }
 if(flow&&Number(flow.addressablePct)===0)return advice('Check whether the position has changed.','Is any of that '+pair+' flow now open to an outside provider?');
 if(hedge.discovery||hedge.record?.status==='yes')return advice('Find the next decision on cover.','When do you next review how much currency to hedge?');
 if(flow)return advice('Find the next conversion date.','When will you next need a rate for '+pair+'?');
 if(hedge.record?.status==='group')return advice('Check where FX decisions sit.','Which FX decisions, if any, can your team make locally?');
 if(hedge.record?.status==='natural')return advice('Check the amount left to convert.','After matching receipts with costs, what currency do you still need to buy or sell?');
 if(fx.provider)return advice('Understand the reason to review.','What would make you compare your current FX provider with another one?');
 const currency=currencies.find(c=>c!=='GBP');
 if(currency)return advice('Check whether the currency is actually exchanged.','Do you convert any '+currency+' receipts or payments yourselves?');
 if(/recruit|staffing/i.test(lead.standardisedIndustry||lead.sector))return advice('Check whether fees lead to a conversion.','Do any placement fees come in outside sterling?');
 return advice('Establish whether there is an FX need.','Which payments or receipts, if any, do you convert into another currency?');
}

// All restrictions are checked against the selected record and its actual tasks.
// No action is executed here. A task date alone never establishes buyer agreement.
export function bookCoach(state:State,lead:Lead,review:Review|undefined,now:Date){
 const row=review?.lead.id===lead.id?review:undefined;
 const tasks=state.tasks.filter(t=>t.leadId===lead.id);
 const pending=tasks.filter(t=>t.status==='pending').sort((a,b)=>
  Number(protectedTask(b))-Number(protectedTask(a))||Number(isDue(b,now))-Number(isDue(a,now))||
  a.dueAt.localeCompare(b.dueAt)||(a.dueTime||'23:59').localeCompare(b.dueTime||'23:59'));
 const task=pending.find(protectedTask)||pending.find(t=>t.id===row?.task?.id)||pending[0];
 const activities=state.activities.filter(a=>a.leadId===lead.id&&Date.parse(a.at)<=+now);
 const history=conversationIndex({...state,leads:[lead],tasks,activities},now).get(lead.id)?.company;
 const chat=history?.conversation;
 const saved=activities.filter(a=>a.type==='Note'&&a.notes?.trim()).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];
 const source=row?.source??(saved&&(!chat||Date.parse(saved.at)>chat.time)?{at:saved.at,text:saved.notes,contactId:saved.contactId}:null);
 const chatText=chat&&[chat.notes,chat.followUpNotes].filter(Boolean).join('\n').trim();
 const text=source?.text||chatText||'';
 const noteAt=source?.text?source.at:chat?.at;
 const signal=buyerSignal(text)?.kind;
 const misses=activities.filter(a=>a.type==='Call'&&a.outcome==='No answer'&&
  (!chat||Date.parse(a.at)>chat.time)&&(!task?.contactId||task.contactId===a.contactId)).length;
 const context=chat?'Conversation logged '+localDate(new Date(chat.at))+
  (task?.contactId&&chat.contactId!==task.contactId?' · verify the contact':''):'No conversation logged';
 const clue=misses?' · '+misses+' unanswered '+(misses===1?'call':'calls')+(chat?' since then':''):'';
 const sourceContact=source?.text?source.contactId:chat?.contactId;
 const unavailable=(id?:string|null)=>!!id&&!lead.contacts.some(c=>c.id===id&&contactAllowed(state,lead,c));
 const future=task&&!isDue(task,now);
 const held=leadRestriction(state,lead,now);
 const overdue=task&&protectedTask(task)&&(task.dueAt<localDate(now)||!!task.dueTime&&+scheduledAt(task)<+now);
 const warning=(()=>{
  if(suppressed(state,lead)||signal==='stop'||chat?.outcome==='Take Me Off the List')return 'Contact restriction. Check its scope.';
  if(lead.stage==='First Trade')return 'Acquisition complete.';
  if(lead.status!=='Active')return 'Outside active prospecting.';
  if(lead.crmClearance==='hold')return 'Ownership on hold.';
  if(lead.leadPool==='reserve')return 'In reserve.';
  if(held)return 'Verify current Salesforce clearance.';
  if(unavailable(task?.contactId)||unavailable(sourceContact))return 'Contact unavailable or restricted.';
  if(row?.section==='caution'||signal&&['wait','bounce','decline'].includes(signal))return 'Check the latest buyer instruction.';
  if(!task)return 'No pending task.';
  if(slot(task)==='Check date')return 'Check the saved schedule.';
  if(overdue)return 'Check the missed commitment.';
  if(future)return 'Respect the scheduled date.';
  // This book is separate from the Small Business queue. Its selection in
  // Focus must never silently open cold coaching on this screen.
  if(task.type==='call'&&!protectedTask(task)){
   const assessment=core.commercialAssessment(state,lead);
   if(assessment.override==='exclude')return 'Excluded from cold prospecting.';
   if(assessment.researchHold&&!(assessment.override==='allow'&&typeof assessment.overrideReason==='string'&&assessment.overrideReason.trim()))return 'Commercial research hold.';
   if(core.smallBusiness(state,lead))return 'Assigned to Small Business.';
  }
  if(row?.block||!core.isEligibleTask(state,task)||taskRestriction(state,task,now))return 'Review task restrictions before any outreach.';
  if(sourceContact&&task.contactId&&sourceContact!==task.contactId)return 'Verify the handover between contacts.';
  if(!task.contactId||!['call','callback'].includes(task.type))return 'Review the saved task first.';
  if(channel(state,lead,task.type,task.contactId,task.methodId)?.method.doNotCall)return 'Number marked do not call.';
  return '';
 })();
 const internal=!!warning||!!signal&&signal!=='pricing'||['Account Open','Onboarding'].includes(lead.stage);
 const plan=(()=>{
  if(suppressed(state,lead)||signal==='stop'||chat?.outcome==='Take Me Off the List')return checks.stop;
  if(lead.stage==='First Trade')return advice('Keep acquisition complete.','Who owns ongoing FX service?');
  if(lead.status!=='Active')return advice('Preserve the current status.','What decision or restriction is already recorded?');
  if(signal&&signal!=='pricing')return checks[signal];
  if(lead.stage==='Account Open')return checks.payment;
  if(lead.stage==='Onboarding')return checks.onboarding;
  if(task&&taskLabel(task)==='Meeting')return overdue?advice('Confirm the meeting outcome.','Was a next FX decision agreed?'):checks.invitation;
  if(overdue)return advice('Reconcile the original commitment.','Was the promised action completed or rescheduled?');
  if(internal)return signal?checks[signal]:advice('Verify the next step internally.','What FX decision is outstanding and who owns it?');
  return discovery(state,lead,signal);
 })();
 const schedule=task?'Saved task · '+taskLabel(task)+' · '+slot(task):'No pending task';
 // Only fixed vocabulary and validated schedule fields may reach the clipboard.
 // Do not copy notes, financial details, names, addresses or free-form blockers.
 const stage=core.STAGES.includes(lead.stage)?lead.stage:'Stage unverified';
 const savedPlan=opportunityPlan(state,lead.id);
 const handover=['Internal review · '+stage,schedule,warning&&warning!=='No pending task.'?warning:'',
  !task&&savedPlan.nextStep.trim()?'Next step noted in SalesOS. Verify timing.':'',
  savedPlan.barrier.trim()?'Blocker recorded in SalesOS.':'','Suggested check · '+plan.objective].filter(Boolean).join('\n');
 return {...plan,internal,warning,schedule,context:context+clue,handover,
  note:text&&noteAt&&Date.parse(noteAt)<=+now?{text,at:validDate(noteAt)?noteAt:localDate(new Date(noteAt))}:null};
}
