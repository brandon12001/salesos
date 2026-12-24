import type {Lead,State,Task} from '../types';
import {core} from './core';
import {contactAllowed,suppressed,usableMethod} from './intelligence/eligibility';
import {dateAge,protectedTask} from './intelligence/evidence';
import {companyIdentity,roleRank,seniorRole} from './seniorRoles';
import {reserveStepAllowed} from './kpiFirst';
import type {RouteCheck} from './outreach';

export const CALLABLE_TARGET=300;
type Route={contactId:string;methodId:string;phone:string};
type Routes=Map<string,Route[]>;

function routes(s:State,l:Lead,check?:RouteCheck):Routes {
 const rows:Routes=new Map();
 for(const c of [...l.contacts].sort((a,b)=>roleRank(a.title)-roleRank(b.title))){
  if(check?.(l.id,c.id,'call')||!c.name.trim()||!seniorRole(c.title)||!contactAllowed(s,l,c))continue;
  const usable=[...c.methods].filter(m=>['mobile','phone'].includes(m.kind)&&!m.doNotCall&&usableMethod(m))
   .sort((a,b)=>Number(b.kind==='mobile')-Number(a.kind==='mobile'))
   .map(m=>({contactId:c.id,methodId:m.id,phone:core.phoneDial(m.value) as string}));
  if(usable.length)rows.set(l.id+':'+c.id,usable);
 }
 return rows;
}

// One slot per person and per normalised phone. A person with two available
// routes can use the other one when a colleague shares the first number.
function matched(rows:Routes){
 const owners=new Map<string,string>();
 function claim(id:string,seen:Set<string>):boolean {
  for(const {phone} of rows.get(id)||[]){
   if(seen.has(phone))continue;
   seen.add(phone);
   const owner=owners.get(phone);
   if(!owner||claim(owner,seen)){owners.set(phone,id);return true;}
  }
  return false;
 }
 for(const id of rows.keys())claim(id,new Set());
 return owners.size;
}

export function callableTopUpPlan(s:State,now:Date,check?:RouteCheck){
 const promises=new Set(s.tasks.filter(t=>t.status==='pending'&&protectedTask(t)).map(t=>t.leadId));
 const allActivePhones=new Set<string>();
 const cold=(l:Lead)=>{
  const age=dateAge(l.crmCheckedAt,now),review=core.commercialAssessment(s,l);
  const override=review.override==='allow'&&String(review.overrideReason||'').trim();
  return l.status==='Active'&&l.stage==='Prospecting'&&!l.lastMeaningfulAt&&(l.readiness||1)<=2&&!suppressed(s,l)
   &&!promises.has(l.id)&&l.crmClearance==='cleared'&&age!==null&&age>=0&&age<=30
   &&!['blocked','paused','complete'].includes(l.sequenceState)&&!core.smallBusiness(s,l)
   &&review.override!=='exclude'&&(!review.researchHold||override)&&(review.classification!=='below'||override);
 };
 let active:Routes=new Map();
 const activeIdentity=new Set<string>(),activeNumbers=new Set<string>();
 for(const l of s.leads){
  if(l.leadPool!=='active')continue;
  activeIdentity.add(companyIdentity(l.company));if(l.companyNumber)activeNumbers.add(l.companyNumber);
  if(l.status==='Active'){
   for(const c of l.contacts)for(const m of c.methods){
    if(['phone','mobile'].includes(m.kind)&&m.value)allActivePhones.add(core.phoneDial(m.value));
   }
  }
  if(!cold(l))continue;
  for(const [k,v] of routes(s,l,check))active.set(k,v);
 }
 const count=matched(active), minimum=s.settings.reserveMinScore??60;
 const ready:Array<{leadId:string;route:Route}>=[];
 let projected=count;
 if(s.sequence[0]?.type==='call'&&projected<CALLABLE_TARGET)for(const l of core.reserveRank(s) as Lead[]){
  const identity=companyIdentity(l.company);
  if(!identity||activeIdentity.has(identity)||l.companyNumber&&activeNumbers.has(l.companyNumber)
   ||!cold(l)||core.reserveEligibility(s,l,minimum)||!core.commercialAutoEligible(s,l)
   ||s.tasks.some(t=>t.leadId===l.id&&t.status==='pending'))continue;
  const candidate=routes(s,l,check);
  // The stock top-up deliberately assigns a named senior contact. Verify
  // that exact first task, including its method, before changing the pool.
  const route=[...candidate.values()].flat().find(r=>!allActivePhones.has(r.phone)&&reserveStepAllowed(s,l,now,check,r));
  if(!route)continue;
  const combined=new Map([...active,...candidate]),next=matched(combined);
  if(next<=projected||next>CALLABLE_TARGET)continue;
  ready.push({leadId:l.id,route});
  for(const r of candidate.values())for(const m of r)allActivePhones.add(m.phone);
  activeIdentity.add(identity);if(l.companyNumber)activeNumbers.add(l.companyNumber);
  projected=next;active=combined;
  if(projected===CALLABLE_TARGET)break;
 }
 return {count,projected,ready};
}

export function topUpCallableProspects(s:State,now:Date,check?:RouteCheck){
 if(s.settings.callableTopUp!==1)return 0;
 const {ready}=callableTopUpPlan(s,now,check);let added=0;
 for(const choice of ready){
  const offset=s.tasks.length;
  const result=core.activateReserve(s,[choice.leadId],{minScore:s.settings.reserveMinScore??60,automatic:true});
  if(!result.activated)continue;
  const call=s.tasks.slice(offset).find(t=>t.leadId===choice.leadId&&t.type==='call'&&t.status==='pending') as Task|undefined;
  if(!call)throw Error('Reserve activation did not create an eligible first call.');
  call.contactId=choice.route.contactId;call.methodId=choice.route.methodId;
  added++;
 }
 return added;
}
