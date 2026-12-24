import type {Contact,Lead,State,Task} from '../types';
import type {ResearchRow} from './dailyResearch';
import {contactAllowed,suppressed,usableMethod} from './intelligence/eligibility';
import {protectedTask} from './intelligence/evidence';
import {contactFor,phoneMethodFor} from './helpers';
import {recoveryHold,recoveryPriority,recoveryReviews,type Review} from './salesManager';
import {researchChecks,reviewLog,verified,type Check,type Decision} from './outreachReview';
import {roleRank,seniorRole} from './seniorRoles';

export type Feed={rows:Map<string,ResearchRow>;status:'local'|'loading'|'ready'|'error'};
export const external=(t:Task)=>['call','callback','email','linkedin_connect','linkedin_message'].includes(t.type);
export type RouteCheck=(leadId:string,contactId:string,type:Task['type'],task?:Task)=>string;
export function outreachPolicy(s:State,feed:Feed,now:Date,reviews=recoveryReviews(s,now,undefined,true)){
 const byLead=new Map(s.leads.map(l=>[l.id,l]));
 const review=new Map(reviews.map(r=>[r.lead.id,r]));
 const checks=new Map<string,Check[]>(),decisions=new Map<string,Decision>();
 for(const record of reviewLog(s).checks)if(record?.stamp&&!decisions.has(record.stamp))decisions.set(record.stamp,record);
 const mismatch=new Set<string>();
 for(const [id,row] of feed.rows){
  const l=byLead.get(id);
  if(!l)continue;
  if(row.company!==l.company||row.company_number!==(l.companyNumber||'')){mismatch.add(id);continue}
  const warnings=researchChecks(l,row,now);
  if(warnings.length)checks.set(id,warnings);
 }
 const unavailable=feed.status==='error'?'Research unavailable. Refresh before outreach.':feed.status==='loading'?'Checking outreach restrictions…':'';
 const open=(c:Check)=>c.hard||!verified(decisions.get(c.stamp),now);
 function research(leadId:string,contactId?:string|null){
  if(unavailable)return unavailable;
  if(mismatch.has(leadId))return 'Company identity changed. Recheck the research match.';
  const flag=checks.get(leadId)?.find(c=>(!c.contactId||c.contactId===contactId)&&open(c));
  return flag?.finding.fact||'';
 }
 const route:RouteCheck=(leadId,contactId,type,t)=>{
  const l=byLead.get(leadId),c=l?.contacts.find(x=>x.id===contactId);
  if(!l||suppressed(s,l)||l.crmClearance==='hold'||['Disqualified','Closed Lost'].includes(l.status))return 'Company unavailable for outreach.';
  if(contactId&&(!c||!contactAllowed(s,l,c)))return 'Contact unavailable for outreach.';
  const issue=research(leadId,contactId);
  if(issue)return issue;
  const r=review.get(leadId);
  if(!r)return '';
  const direct=t?.type===type&&(!t.contactId||t.contactId===contactId)?{...t,contactId}:null;
  const probe=direct||{...t,id:'route-check',leadId,contactId,type,origin:'sequence',isCommitment:false,dueAt:'',dueTime:'',dedupeKey:''} as Task;
  return recoveryHold(r,probe);
 };
 function task(t:Task){
  if(!t.leadId||!external(t))return '';
  const l=byLead.get(t.leadId);
  const c=t.contactId||contactFor(l,t)?.id;
  if(!c)return 'Choose the intended contact first.';
  const hold=route(t.leadId,c,t.type,t);
  if(!hold&&['call','callback'].includes(t.type)&&!phoneMethodFor(l?.contacts.find(x=>x.id===c)||null,t))return 'Check the phone number or calling restriction.';
  return hold;
 }
 const blocked=new Map<string,{task:Task;reason:string}[]>();
 for(const t of s.tasks){
  if(!t.leadId||t.status!=='pending'||!external(t))continue;
  const reason=task(t);
  if(reason){
   const list=blocked.get(t.leadId)||[];
   list.push({task:t,reason});blocked.set(t.leadId,list);
  }
 }
 return {route,task,research,checks,open,blocked,review,decisions,unavailable,feed,mismatch};
}
export type Policy=ReturnType<typeof outreachPolicy>;
export function prioritize<T>(items:T[],get:(x:T)=>Task,review:ReadonlyMap<string,Review>,now:Date){
 return items.map((item,index)=>{
  const t=get(item),r=review.get(t.leadId||'');
  return {item,index,rank:protectedTask(t)?0:recoveryPriority(r,t,now)};
 }).sort((a,b)=>a.rank-b.rank||a.index-b.index).map(v=>v.item);
}
export function contactOptions(state:State,lead:Lead,policy:Policy){
 if(suppressed(state,lead)||lead.status!=='Active'||lead.crmClearance==='hold')return [];
 const people=lead.contacts.filter(c=>contactAllowed(state,lead,c)&&!!c.name.trim());
 const signals=new Map<string,string>();
 for(const a of state.activities){
  if(a.leadId!==lead.id||!a.contactId||a.type!=='Call'||!['Meaningful conversation','Positive response — interested','Callback requested','Meeting booked'].includes(a.outcome))continue;
  if(Number.isFinite(Date.parse(a.at))&&a.at>(signals.get(a.contactId)||''))signals.set(a.contactId,a.at);
 }
 return people.map((contact:Contact)=>{
  const issue=policy.research(lead.id,contact.id);
  const owner=contact.roleStatus==='decision_maker',title=seniorRole(contact.title);
  const all=contact.methods.filter(usableMethod);
  const reasons=all.map(m=>policy.route(lead.id,contact.id,m.kind==='email'?'email':m.kind==='linkedin'?(contact.linkedinConnected?'linkedin_message':'linkedin_connect'):'call'));
  const methods=all.filter((_,i)=>!reasons[i]);
  const held=issue||(!methods.length&&reasons.find(Boolean))||'';
  const routes=[...new Set(methods.map(m=>m.kind==='phone'||m.kind==='mobile'?'Phone':m.kind==='email'?'Email':'LinkedIn'))];
  const last=signals.get(contact.id)||'';
  return {contact,owner,title,held,last,routes,rank:(held?100:0)+(owner?0:title?10+roleRank(contact.title):20)+(routes.length?0:30)};
 }).sort((a,b)=>a.rank-b.rank||b.last.localeCompare(a.last)||a.contact.id.localeCompare(b.contact.id));
}
