import type {State,Task} from '../types';
import {core} from './core';
import {channel,leadRestriction,taskRestriction} from './intelligence/eligibility';
import {isDue,localDate,protectedTask} from './intelligence/evidence';
import {minuteKpi,registry} from './callLogImport';
import {industryAllowsTask} from './industryFocus';
import {callRouteAllowed} from './kpiFirst';
import type {RouteCheck} from './outreach';
import {classifyFocusLead,compareBestLeads,matchesWorkQueue,selectedQueue,type FocusClassification} from './workQueues';

const PREFIX='call-supply:';
const CALLS=new Set(['call','callback']);
const ROUTINE=new Set(['email','linkedin_connect','linkedin_message']);
const FAILED=new Set(['No answer','Gatekeeper','Answered — No Conversation']);
const WARM=new Set(['Meaningful conversation','Callback requested','Meeting booked']);
export const isSupplyCall=(t:Task)=>t.type==='call'&&t.dedupeKey?.startsWith(PREFIX)===true;
const sourceId=(t:Task)=>t.dedupeKey.slice(PREFIX.length);

// This supplements existing cold outreach. It never activates a reserve lead,
// completes its source email or pulls an agreed/future call forward.
export function activeCallSupplyPlan(s:State,now:Date,check?:RouteCheck){
 const date=localDate(now),pending=s.tasks.filter(t=>t.status==='pending'),byLead=new Map<string,Task[]>(),taskById=new Map(s.tasks.map(t=>[t.id,t]));
 for(const t of pending){if(t.leadId){const rows=byLead.get(t.leadId)||[];rows.push(t);byLead.set(t.leadId,rows)}}
 const history=new Map<string,{last:string;contact:string;failed:number;warm:boolean;today:boolean}>(),calledNumbers=new Set<string>();
 for(const a of s.activities){
  if(a.type!=='Call'||!a.leadId||!Number.isFinite(Date.parse(a.at))||Date.parse(a.at)>+now)continue;
  const day=localDate(new Date(a.at)),h=history.get(a.leadId)||{last:'',contact:'',failed:0,warm:false,today:false};
  if(a.at>h.last){h.last=a.at;h.contact=a.contactId||''}
  if(FAILED.has(a.outcome)&&a.answerReason!=='Declined to speak'&&+now-Date.parse(a.at)<=30*86400000)h.failed++;
  if(WARM.has(a.outcome)||a.answerReason==='Declined to speak')h.warm=true;
  h.today||=day===date;history.set(a.leadId,h);
  if(day===date){const t=taskById.get(a.taskId||''),l=s.leads.find(l=>l.id===a.leadId),c=l?.contacts.find(c=>c.id===(a.contactId||t?.contactId));const m=c?.methods.find(m=>m.id===t?.methodId)||c&&core.anyPhone(c);if(m)calledNumbers.add(core.phoneDial(m.value))}
 }
 for(const r of registry(s).records)if(r.date===date)calledNumbers.add(core.phoneDial(r.number));
 const selected=selectedQueue(s),classes=new Map<string,FocusClassification>();
 const classification=(l:State['leads'][number])=>{if(!classes.has(l.id))classes.set(l.id,classifyFocusLead(s,l,now));return classes.get(l.id)!};
 function candidate(source:Task,ignore='',existing=false){
  const l=s.leads.find(l=>l.id===source.leadId),tasks=byLead.get(source.leadId||'')||[],h=history.get(source.leadId||'');
  if(!l||!ROUTINE.has(source.type)||!['sequence','followup'].includes(source.origin)||source.dueTime||protectedTask(source)||!isDue(source,now)||!core.isEligibleTask(s,source)||taskRestriction(s,source,now,false,false,existing)||!existing&&!core.commercialAutoEligible(s,l))return null;
  if(l.stage!=='Prospecting'||(l.readiness||1)>2||l.lastMeaningfulAt||['paused','blocked','complete'].includes(l.sequenceState)||leadRestriction(s,l,now)||['opportunity','qualified'].includes(classification(l).category))return null;
  if(tasks.some(t=>t.id!==ignore&&(protectedTask(t)||CALLS.has(t.type)||['research','review','deal','manual'].includes(t.type))))return null;
  if(!h?.last||h.warm||h.today||h.failed>=3||!h.failed||core.businessAdd(localDate(new Date(h.last)),2)>date)return null;
  const route=channel(s,l,'call',source.contactId);if(!route||(!existing&&check?.(l.id,route.contact.id,'call'))||route.contact.id!==h.contact||calledNumbers.has(core.phoneDial(route.method.value)))return null;
  return {lead:l,source,route,last:h.last};
 }
 const stale=pending.filter(isSupplyCall).filter(t=>{const source=taskById.get(sourceId(t)),c=source&&candidate(source,t.id,true);return !c||c.route.contact.id!==t.contactId||!channel(s,c.lead,'call',t.contactId,t.methodId)});
 const staleIds=new Set(stale.map(t=>t.id));
 // A policy pause withholds this call from today's supply without cancelling
 // its task. Only a structurally stale supplemental call can be cancelled.
 const due=pending.filter(t=>!staleIds.has(t.id)&&CALLS.has(t.type)&&isDue(t,now)&&core.isEligibleTask(s,t)&&!taskRestriction(s,t,now,false,false)&&industryAllowsTask(s,t)&&callRouteAllowed(s,t,check)&&(protectedTask(t)||matchesWorkQueue(selected,t.leadId?classification(core.getLead(s,t.leadId)):undefined)));
 const calls=minuteKpi(s,now).calls,target=Math.max(1,Math.min(1000,Math.floor(s.settings.callGoal||100))),needed=Math.max(0,target-calls-due.length);
 const enabled=s.settings.coldCallMode===1&&s.settings.kpiFirstMode!==1&&!!((s.settings.intelligenceWorkDays??62)&(1<<now.getDay()));
 const usedLeads=new Set<string>(),usedPhones=new Set(calledNumbers);
 for(const t of pending.filter(t=>CALLS.has(t.type)&&!staleIds.has(t.id))){const l=s.leads.find(l=>l.id===t.leadId),route=l&&channel(s,l,t.type,t.contactId,t.methodId);if(route)usedPhones.add(core.phoneDial(route.method.value))}
 const ranked=enabled&&needed>0?pending.flatMap(source=>{
  const c=candidate(source);return c&&industryAllowsTask(s,{...source,type:'call'})&&matchesWorkQueue(selected,classification(c.lead))?[c]:[];
 }).sort((a,b)=>(selected==='best'?compareBestLeads(classification(a.lead),classification(b.lead)):Number(classification(b.lead).category==='gold')-Number(classification(a.lead).category==='gold'))||a.source.dueAt.localeCompare(b.source.dueAt)||a.source.createdAt.localeCompare(b.source.createdAt)||a.source.id.localeCompare(b.source.id)):[];
 const add=ranked.filter(c=>{
  const number=core.phoneDial(c.route.method.value);if(usedLeads.has(c.lead.id)||usedPhones.has(number))return false;
  usedLeads.add(c.lead.id);usedPhones.add(number);return true;
 }).slice(0,needed);
 return {date,target,calls,available:due.length,needed,add,stale};
}
export function replenishActiveCallSupply(s:State,now:Date,check?:RouteCheck){
 const plan=activeCallSupplyPlan(s,now,check);let added=0;
 for(const t of plan.stale)core.cancelTasks(s,core.getLead(s,t.leadId),(x:Task)=>x.id===t.id,'Call supply source, contact eligibility or protected next step changed');
 for(const c of plan.add){
  const t=core.addTask(s,c.lead,'call','Follow-up call · '+c.lead.company,plan.date,{origin:'followup',contactId:c.route.contact.id,methodId:c.route.method.id,stepIndex:null,dedupeKey:PREFIX+c.source.id,description:'Additional call while the call queue is short. Existing '+c.source.type.replace(/_/g,' ')+' work remains pending. Last unsuccessful call: '+localDate(new Date(c.last))+'.',objective:c.lead.callObjective||'Reach the relevant decision-maker and establish whether an FX discussion is useful',successCriteria:'Record the actual outcome and agree the next appropriate action if reached'});
  if(t)added++;
 }
 return {added,cancelled:plan.stale.length,available:plan.available+added,target:plan.target,calls:plan.calls};
}
export function assertSupplyCallCurrent(s:State,t:Task,now:Date){
 if(isSupplyCall(t)&&activeCallSupplyPlan(s,now).stale.some(x=>x.id===t.id))throw Error('This supplemental call is no longer appropriate. Review the updated queue before logging.');
}
