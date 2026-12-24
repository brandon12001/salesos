import type {Activity,Lead,State,Task} from '../types';
import {touch} from './bookCoverage';
import {ukCallDate} from './callLogImport';
import {MIN_SAMPLE} from './intelligence/analytics';
import {DAY,protectedTask,validDate} from './intelligence/evidence';
import {contactAllowed,leadRestriction} from './intelligence/eligibility';
import {bound,conflicts,example,flagged} from './revenueIntelligence';
import {seniorRole,type SeniorRole} from './seniorRoles';

const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const shift=(day:string,n:number)=>new Date(Date.parse(day+'T00:00Z')+n*DAY).toISOString().slice(0,10);
const times=['Before noon','Noon to 3 pm','From 3 pm'];
const substantive=new Set(['connected','positive_response','meeting_booked']);
type Result='miss'|'pickup'|'substantive'|'unknown';
type Dial={time:string;role:SeniorRole|null;result:Result;taskId:string};
export type CallBand={label:string;known:number;unknown:number;pickedUp:number;meaningful:number};
type Group={role:SeniorRole|null;companies:number;bands:CallBand[];hint:string};

// Use the recorded outcome and named contact only. Neither call duration nor
// the decision_maker flag records a job title or establishes a conversation.
function outcome(a:Activity,t:Task):Result{
  if((a.callOutcome!=null&&typeof a.callOutcome!=='string')||(a.outcome!=null&&typeof a.outcome!=='string'))return 'unknown';
  const code=touch(a,t)?.code;
  if(!code||code==='left_company')return 'unknown';
  const answered=code!=='no_answer';
  if(a.answered!==undefined&&a.answered!==answered)return 'unknown';
  return !answered?'miss':substantive.has(code)?'substantive':'pickup';
}

function roleFor(lead:Lead,id?:string|null){
  if(!id)return null;
  const people=lead.contacts.filter(c=>c.id===id);
  return people.length===1?seniorRole(people[0].title):null;
}

// Only completed, traceable routine work has a known sampling frame. In
// particular, a missed promise may be stored as an ordinary-looking retry.
export function routine(t:Task){
  return t.type==='call'&&!protectedTask(t)&&!t.dueTime&&!t.fridayCallDate&&
    ['sequence','followup','intelligence'].includes(t.origin)&&
    !t.sourceActivityIds?.length&&!/^(?:retry|friday):/.test(t.dedupeKey);
}

function dialTime(a:Activity,start:string,today:string){
  if(typeof a.at!=='string'||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(a.at)||
      !validDate(a.at.slice(0,10)))return '';
  const at=new Date(a.at);
  if(!Number.isFinite(+at))return '';
  const day=ukCallDate(at);
  if(day<start||day>=today)return '';
  // An imported start time can cross a band boundary before the outcome is logged.
  const local=a.phoneCallLocalTime;
  if(local)return typeof local==='string'&&local.startsWith(day+' ')&&/^\d{4}-\d\d-\d\d ([01]\d|2[0-3]):[0-5]\d$/.test(local)?local+':00.000':'';
  return day+' '+clock.format(at)+at.toISOString().slice(16,-1);
}

// Require separated 95% Wilson intervals, even treating every unknown as
// unfavourable in the leading band and favourable in the comparison band.
// This is a screen for a pattern worth testing, never a prediction.
function suggestion(role:SeniorRole|null,bands:CallBand[]){
  if(!role)return '';
  const rate=(b:CallBand)=>b.meaningful/b.known;
  const [best,...rest]=bands.filter(b=>b.known>=MIN_SAMPLE).sort((a,b)=>rate(b)-rate(a));
  if(!rest.length||best.meaningful<3)return '';
  const lower=bound(best.meaningful,best.known+best.unknown,-1);
  if(rest.some(b=>rate(best)-rate(b)<0.1||lower<=bound(b.meaningful+b.unknown,b.known+b.unknown,1)))return '';
  return role+' · Try calling '+best.label.toLowerCase()+' London time. Substantive calls · '+
    best.meaningful+'/'+best.known+' vs '+rest[0].meaningful+'/'+rest[0].known+' '+rest[0].label.toLowerCase()+'.';
}

export function callLearning(state:State,now:Date){
  const today=ukCallDate(now),start=shift(today,-90);
  const leads=flagged(state.meta)?[]:state.leads.filter(l=>!example(l));
  const ambiguous=conflicts(leads);
  const companies=new Map(leads.filter(l=>l.id&&!ambiguous.has(l.id)).map(l=>[l.id,l]));
  const tasks=new Map<string,Task|null>(),protectedLeads=new Set<string>();
  for(const task of state.tasks){
    tasks.set(task.id,tasks.has(task.id)?null:task);
    if(task.leadId&&task.status==='pending'&&(protectedTask(task)||task.origin==='callback_retry'||
       task.type==='deal'||task.origin==='opportunity'))protectedLeads.add(task.leadId);
  }
  const first=new Map<string,Dial>(),byId=new Map<string,Dial>(),byTask=new Map<string,Dial>();
  const disputed=new Set<string>();
  for(const a of state.activities){
    if(a.type!=='Call'||!a.id||!a.leadId||!a.taskId||flagged(a))continue;
    const lead=companies.get(a.leadId),task=tasks.get(a.taskId);
    if(!lead||!task||task.leadId!==lead.id||task.status!=='completed'||!routine(task)||flagged(task))continue;
    const time=dialTime(a,start,today);
    if(!time)continue;
    // Undefined is the legacy case. An explicit null means attribution was
    // removed. Never substitute the company's current primary contact.
    const contact=a.contactId===undefined?task.contactId:a.contactId;
    const dial:Dial={time,taskId:task.id,role:roleFor(lead,contact),result:outcome(a,task)};
    const prev=first.get(lead.id);
    // Duplicate copies agree. Conflicting logs for one call or two outcomes
    // at the same instant cannot be settled by array order after a restore.
    for(const other of [byId.get(a.id),byTask.get(task.id),prev?.time===time?prev:null]){
      if(!other)continue;
      if(other.taskId!==dial.taskId||other.time!==time||other.result!==dial.result||other.role!==dial.role)
        disputed.add(other.taskId).add(dial.taskId);
    }
    byId.set(a.id,dial);
    byTask.set(task.id,dial);
    if(!prev||time<prev.time)first.set(lead.id,dial);
  }
  const groups=new Map<SeniorRole|null,Group>();
  for(const dial of first.values()){
    const role=disputed.has(dial.taskId)?null:dial.role;
    const result=disputed.has(dial.taskId)?'unknown':dial.result;
    let group=groups.get(role);
    if(!group){
      const bands=times.map(label=>({label,known:0,unknown:0,pickedUp:0,meaningful:0}));
      group={role,companies:0,bands,hint:''};
      groups.set(role,group);
    }
    group.companies++;
    const hour=Number(dial.time.slice(11,13)),band=group.bands[hour<12?0:hour<15?1:2];
    if(result==='unknown'){band.unknown++;continue}
    band.known++;
    band.pickedUp+=Number(result!=='miss');
    band.meaningful+=Number(result==='substantive');
  }
  const rows=[...groups.values()];
  for(const row of rows)row.hint=suggestion(row.role,row.bands);
  rows.sort((a,b)=>Number(!!b.hint)-Number(!!a.hint)||Number(!!b.role)-Number(!!a.role)||
    b.companies-a.companies||String(a.role).localeCompare(String(b.role)));
  // Keep contact details out of the report. The caller still checks the
  // selected task against Focus eligibility and any buyer instructions.
  const hints=new Map<string,Map<string,string>>();
  if(rows.some(row=>row.hint))for(const l of companies.values()){
    if(protectedLeads.has(l.id)||l.stage!=='Prospecting'||l.lastMeaningfulAt||leadRestriction(state,l,now))continue;
    for(const c of l.contacts){
      const role=roleFor(l,c.id),hint=role&&groups.get(role)?.hint;
      if(!hint||!contactAllowed(state,l,c))continue;
      const contacts=hints.get(l.id)||new Map<string,string>();
      contacts.set(c.id,hint);
      hints.set(l.id,contacts);
    }
  }
  return {rows,companies:first.size,start,end:shift(today,-1),minimum:MIN_SAMPLE,hints};
}

export type CallLearningReport=ReturnType<typeof callLearning>;
export function timingHint(report:CallLearningReport,leadId:string,contactId:string):string{
  return report.hints.get(leadId)?.get(contactId)||'';
}
