import type {Contact,Lead,State,Task} from '../types';
import {core} from './core';
import {dialFor} from './helpers';
import {industryFocusConfig,industryForLead} from './industryFocus';
import {localDate,protectedTask} from './intelligence/evidence';
import {taskRestriction} from './intelligence/eligibility';
import {compareBestLeads,queueClassifications,selectedQueue} from './workQueues';

export type BestReserveCall={lead:Lead;contact:Contact;methodId:string;phone:string};

// Use the configured sequence's first permitted step and its actual contact.
function firstReadyCall(s:State,lead:Lead,now:Date):BestReserveCall|null{
 const active:Lead={...lead,leadPool:'active'};
 const preview:State={...s,leads:[active],tasks:[]};
 const task:Task|null=core.createSequenceStep(preview,active,0,localDate(now));
 if(!task||task.type!=='call'||!task.methodId||taskRestriction(preview,task,now,false,s.settings.intelligenceMode===1))return null;
 const contact=lead.contacts.find(c=>c.id===task.contactId);
 if(!contact?.name.trim())return null;
 return {lead,contact,methodId:task.methodId,phone:dialFor(contact,task)};
}

export function bestReserveSupply(s:State,now:Date,classes=queueClassifications(s,now)){
 const industry=industryFocusConfig(s),minimum=s.settings.reserveMinScore??60;
 const calls:BestReserveCall[]=[],byIndustry=new Map<string,number>();
 let total=0;
 for(const lead of core.reserveRank(s) as Lead[]){
  if(!classes.get(lead.id)?.bestFit||core.reserveEligibility(s,lead,minimum)||!core.commercialAutoEligible(s,lead))continue;
  const call=firstReadyCall(s,lead,now);
  if(!call)continue;
  const category=industryForLead(s,lead);
  total++;
  byIndustry.set(category,(byIndustry.get(category)||0)+1);
  if(!industry.enabled||industry.category===category)calls.push(call);
 }
 calls.sort((a,b)=>compareBestLeads(classes.get(a.lead.id)!,classes.get(b.lead.id)!));
 return {calls,byIndustry,total};
}

export function activateBestReserve(s:State,expected:BestReserveCall,now:Date,startCall=false){
 if(selectedQueue(s)!=='best')throw Error('Select Best leads to activate a prospect here.');
 if(startCall&&s.tasks.some(t=>protectedTask(t)&&core.isEligibleTask(s,t)&&!taskRestriction(s,t,now))){
  throw Error('A promised action is now due. Return to the recommended task.');
 }
 const next=bestReserveSupply(s,now).calls[0];
 if(!next||next.lead.id!==expected.lead.id||next.contact.id!==expected.contact.id||next.methodId!==expected.methodId||next.phone!==expected.phone){
  throw Error('The next reserve call has changed. Review the current company and number.');
 }
 const firstNewTask=s.tasks.length;
 const result=core.activateReserve(s,[next.lead.id],{minScore:s.settings.reserveMinScore??60});
 if(result.activated!==1)throw Error('This prospect is no longer ready for activation.');
 const task=s.tasks.slice(firstNewTask).find(t=>t.leadId===next.lead.id&&t.type==='call'&&t.contactId===next.contact.id&&t.methodId===next.methodId);
 if(!task||!core.isEligibleTask(s,task)||taskRestriction(s,task,now,false,s.settings.intelligenceMode===1)){
  throw Error('The first call is no longer eligible. Refresh the suggestion.');
 }
 return {company:next.lead.company,phone:next.phone,task};
}
