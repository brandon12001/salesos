import type {Contact, Lead, Method, State, Task} from '../types';
import {core} from './core';
import {registry, ukCallDate} from './callLogImport';
import {assertPendingAction} from './activityWorkflow';
import {assertSupplyCallCurrent} from './activeCallSupply';
import {contactAllowed, leadRestriction, taskRestriction, usableMethod} from './intelligence/eligibility';
import {isDue, protectedTask} from './intelligence/evidence';
import {classifyWork, setWorkQueue} from './workQueues';

export function fridayDate(now:Date) {
  const date = ukCallDate(now);
  return new Date(date+'T12:00:00Z').getUTCDay() === 5 ? date : '';
}

type History = {misses:number; other:boolean; last:string};
export type FridayCall = {
  lead:Lead; contact:Contact; method:Method; task:Task; phone:string; date:string;
  small:string; misses:number; last:string; pickupFree:boolean; reserve:boolean;
};
const isPhone = (m:Method) => m.kind === 'mobile' || m.kind === 'phone';
const keyFor = (lead:Lead, contact:Contact) => lead.id+':'+contact.id;

// Only an attempt attributed to this dial string can establish a no-answer streak.
function phoneHistory(s:State, now:Date) {
  const numbers = new Map<string,History>(), people = new Map<string,string>();
  const tasks = new Map(s.tasks.map(t=>[t.id,t])), leads = new Map(s.leads.map(l=>[l.id,l]));
  const imports = registry(s).records, linked = new Map(imports.filter(r=>r.activityId).map(r=>[r.activityId,r]));
  const seen = new Set<string>();
  function remember(raw:string, day:string, outcome:'miss'|'other'|'unknown') {
    const phone = core.phoneDial(raw) as string;
    if (!phone) return;
    const h = numbers.get(phone) || {misses:0,other:false,last:''};
    if (outcome === 'miss') h.misses++;
    else h.other = true;
    if (day > h.last) h.last = day;
    numbers.set(phone,h);
  }
  for (const a of s.activities) {
    const at = new Date(a.at);
    if (a.type !== 'Call' || seen.has(a.id) || !Number.isFinite(+at) || at > now) continue;
    seen.add(a.id);
    const t = tasks.get(a.taskId || ''), l = leads.get(a.leadId || '');
    const c = l?.contacts.find(c=>c.id === (a.contactId || t?.contactId));
    const imported = linked.get(a.id), day = imported?.date || ukCallDate(at);
    if (l && c) {
      const key = keyFor(l,c);
      if (day > (people.get(key) || '')) people.set(key,day);
    }
    const method = c?.methods.find(m=>m.id === t?.methodId && isPhone(m));
    const phones = new Set(c?.methods.filter(isPhone).map(m=>core.phoneDial(m.value) as string));
    const number = imported?.number || method?.value || (phones.size === 1 ? [...phones][0] : '');
    const missed = a.callOutcome ? a.callOutcome === 'no_answer' : a.outcome === 'No answer';
    if (number) remember(number,day,missed?'miss':'other');
    else if (!missed) for (const possible of phones) remember(possible,day,'unknown');
  }
  const today = ukCallDate(now);
  for (const r of imports) {
    if (r.date > today || (r.activityId && seen.has(r.activityId))) continue;
    remember(r.number,r.date,'unknown');
    if (r.leadId && r.contactId) {
      const key = r.leadId+':'+r.contactId;
      if (r.date > (people.get(key) || '')) people.set(key,r.date);
    }
  }
  return {numbers,people};
}

// Match a saved filing explicitly attributed to this registration. It describes
// accounting size only. It never updates a work classification or an FX assessment.
function smallFiling(l:Lead) {
  if (!/^[a-z0-9]{8}$/i.test(l.companyNumber)) return false;
  const link = 'https://find-and-update.company-information.service.gov.uk/company/'+l.companyNumber.toLowerCase()+'/filing-history/';
  return [l.notes,l.researchRationale,l.businessDescription].some(field=>
    (field || '').split(/\r?\n/).some(line=>{
      const label = /\b(?:accounts for a small company|micro[- ](?:entity|company) accounts) made up to\b/i.exec(line);
      if (!label) return false;
      const url = line.slice(label.index).match(/https?:\/\/[^\s)]+/i)?.[0];
      return !!url && url.toLowerCase().startsWith(link);
    })
  );
}
export function fridayView(s:State) {
  const view={...s,meta:{...s.meta}};
  setWorkQueue(view,'small_business');
  return view;
}
function supplemental(l:Lead,c:Contact,m:Method,day:string):Task {
  const key = 'friday:'+day+':'+l.id+':'+c.id+':'+m.id;
  return {id:key,leadId:l.id,contactId:c.id,methodId:m.id,type:'call',title:'Friday call · '+l.company,
    description:'Friday cold call',dueAt:day,dueTime:'',status:'pending',origin:'followup',stepIndex:null,
    objective:l.callObjective || 'Find out who handles payments in other currencies.',successCriteria:'Log the actual outcome.',
    isCommitment:false,dedupeKey:key,createdAt:day+'T00:00:00Z'};
}
const routineMessage = (t:Task) => ['email','linkedin_connect','linkedin_message'].includes(t.type)
  && ['sequence','followup'].includes(t.origin) && !t.dueTime && !protectedTask(t);
// Only uninterrupted no-answer histories count. A small firm with a prior
// pickup stays behind undialled small firms, however many misses it also has.
const unansweredAttempts = (row:FridayCall) => row.pickupFree ? row.misses : 0;
function ordered(a:FridayCall,b:FridayCall) {
  return unansweredAttempts(b)-unansweredAttempts(a) || Number(!!b.small)-Number(!!a.small)
    || a.last.localeCompare(b.last)
    || Number(b.method.kind==='mobile')-Number(a.method.kind==='mobile')
    || Number(b.contact.roleStatus==='decision_maker')-Number(a.contact.roleStatus==='decision_maker')
    || a.lead.company.localeCompare(b.lead.company) || a.contact.id.localeCompare(b.contact.id) || a.method.id.localeCompare(b.method.id);
}
export function fridayCalls(s:State,now:Date) {
  const day=fridayDate(now);
  if (!day) return [];
  const view=fridayView(s), {numbers,people}=phoneHistory(s,now);
  const pending=new Map<string,Task[]>();
  for (const t of s.tasks) {
    if (!t.leadId || t.status!=='pending') continue;
    const items=pending.get(t.leadId) || [];
    items.push(t); pending.set(t.leadId,items);
  }
  const rows:FridayCall[]=[];
  for (const l of s.leads) {
    if (l.status!=='Active' || l.stage!=='Prospecting' || (l.readiness??1)>2 ||
        ['paused','blocked','complete'].includes(l.sequenceState) || core.commercialProtectedLead(s,l)) continue;
    const assessment=core.commercialAssessment(s,l);
    if (assessment.override==='exclude' ||
        (assessment.researchHold && !(assessment.override==='allow' && assessment.overrideReason?.trim()))) continue;
    const small=core.smallBusiness(s,l) && classifyWork(s,l,now).category==='small_business'?'Small Business':smallFiling(l)?'Small-company filing':'';
    const reserve=l.leadPool==='reserve';
    if (reserve && (!small || core.reserveEligibility(s,l,s.settings.reserveMinScore??60))) continue;
    // Simulate the configured first reserve step on a private copy until an actual dial is logged.
    const lead=reserve?{...l,leadPool:'active' as const}:l;
    const context=reserve?{...view,leads:[lead],tasks:[]}:view;
    if (leadRestriction(context,lead,now)) continue;
    const tasks=pending.get(l.id)||[];
    if (tasks.some(t=>protectedTask(t) || ['opportunity','callback_retry'].includes(t.origin)
        || (t.type!=='call' && !routineMessage(t)) || core.callbackSource(s,t))) continue;
    const reserveTask:Task|null=reserve?core.createSequenceStep(context,lead,0,day):null;
    if (reserve && reserveTask?.type!=='call') continue;
    const calls=reserveTask?[reserveTask]:tasks.filter(t=>t.type==='call');
    // Do not pull a future call or a deferred next step forward to fill this queue.
    if (!calls.length && tasks.length && !tasks.some(t=>isDue(t,now))) continue;
    for (const c of l.contacts) {
      if (!c.name.trim() || c.lastMeaningfulAt || !contactAllowed(context,lead,c)) continue;
      const lastPerson=people.get(keyFor(l,c));
      if (lastPerson && core.businessAdd(lastPerson,2)>day) continue;
      for (const m of c.methods) {
        if (!isPhone(m) || m.doNotCall || !usableMethod(m)) continue;
        const phone=core.phoneDial(m.value) as string, h=numbers.get(phone);
        if (h && core.businessAdd(h.last,2)>day) continue;
        const pickupFree=!!h?.misses && !h.other;
        // One miss alone is too little history to put an ordinary lead in Friday Mode.
        if (!small && (!pickupFree || h.misses<2)) continue;
        const existing=calls.find(t=>isDue(t,now) && (t.contactId || core.preferredContact(lead,'call')?.id)===c.id &&
          (t.methodId || core.anyPhone(c)?.id)===m.id);
        if (calls.length && !existing) continue;
        const preview=existing && !reserve?{...existing,contactId:c.id,methodId:m.id}:supplemental(l,c,m,day);
        if (!core.isEligibleTask(context,preview) || taskRestriction(context,preview,now,false,s.settings.intelligenceMode===1)) continue;
        rows.push({lead:l,contact:c,method:m,phone,date:day,task:preview,small,misses:h?.misses||0,last:h?.last||'',pickupFree,reserve});
      }
    }
  }
  rows.sort(ordered);
  const seen=new Set<string>();
  return rows.filter(row=>{if(seen.has(row.phone))return false;seen.add(row.phone);return true});
}

export function currentFridayCall(s:State,expected:FridayCall,now:Date) {
  if (!fridayDate(now) || fridayDate(now)!==expected.date) throw Error('Friday Mode is available on Fridays, UK time.');
  const row=fridayCalls(s,now).find(r=>r.lead.id===expected.lead.id && r.contact.id===expected.contact.id &&
    r.method.id===expected.method.id && r.phone===expected.phone && r.task.id===expected.task.id && r.reserve===expected.reserve);
  if (!row) throw Error('This number or its next action has changed. Check the current Friday list.');
  return row;
}
export function prepareFridayCall(s:State,expected:FridayCall,now:Date):Task {
  const row=currentFridayCall(s,expected,now);
  let task:Task|undefined;
  if (row.reserve) {
    const start=s.tasks.length;
    const result=core.activateReserve(s,[row.lead.id],{minScore:s.settings.reserveMinScore??60});
    if (result.activated===1) task=s.tasks.slice(start).find(t=>t.type==='call' && t.leadId===row.lead.id && t.contactId===row.contact.id && t.methodId===row.method.id);
  } else if (row.task.id.startsWith('friday:')) {
    task=core.addTask(s,row.lead,'call',row.task.title,row.date,row.task);
  } else {
    task=core.getTask(s,row.task.id);
    if (task) {task.contactId=row.contact.id;task.methodId=row.method.id;}
  }
  if (!task) throw Error('This Friday call is no longer available.');
  assertSupplyCallCurrent(s,task,now);
  assertPendingAction(fridayView(s),task,now);
  task.fridayCallDate=row.date;
  return task;
}
