import type {Lead,State,Task} from '../types';
import {core} from './core';
import {industryFocusConfig,industryForLead} from './industryFocus';
import {localDate} from './intelligence/evidence';
import {taskRestriction} from './intelligence/eligibility';
import {compareBestLeads,queueClassifications,selectedQueue} from './workQueues';

// Preview the actual first sequence step on a temporary lead. A usable number on
// a different contact does not make an email, repair or suppressed first step callable.
function firstCallIsReady(s:State,l:Lead,now:Date){
 const active:Lead={...l,leadPool:'active'};
 const preview:State={...s,leads:[active],tasks:[]};
 const task:Task|null=core.createSequenceStep(preview,active,0,localDate(now));
 return !!task&&task.type==='call'&&!!active.contacts.find(c=>c.id===task.contactId)?.name.trim()
  &&!taskRestriction(preview,task,now,false,s.settings.intelligenceMode===1);
}

export function bestReserveCandidates(s:State,now:Date,classes=queueClassifications(s,now)):Lead[]{
 const industry=industryFocusConfig(s),minimum=s.settings.reserveMinScore??60;
 return (core.reserveRank(s) as Lead[]).filter(l=>
  classes.get(l.id)?.bestFit&&(!industry.enabled||industryForLead(s,l)===industry.category)
  &&!core.reserveEligibility(s,l,minimum)&&core.commercialAutoEligible(s,l)&&firstCallIsReady(s,l,now)
 ).sort((a,b)=>compareBestLeads(classes.get(a.id)!,classes.get(b.id)!));
}

export function activateBestReserve(s:State,expectedId:string,now:Date){
 if(selectedQueue(s)!=='best')throw Error('Select Best leads to activate a prospect here.');
 const next=bestReserveCandidates(s,now)[0];
 if(!next||next.id!==expectedId)throw Error('The top eligible reserve lead changed. Review the current suggestion.');
 const result=core.activateReserve(s,[expectedId],{minScore:s.settings.reserveMinScore??60});
 if(result.activated!==1)throw Error('This prospect is no longer ready for activation.');
 return next.company;
}
