import type {Activity,Lead,State} from '../types';
import {core} from './core';
import {callPreparation} from './callPreparation';
import {validHedgeEvidence} from './hedgingEvidence';
import {touch} from './bookCoverage';
import {ukCallDate} from './callLogImport';
import {industryForLead,industryOptions} from './industryFocus';
import {companyDomain,companyIdentity} from './seniorRoles';
import {validFxPair} from './bookQuality';
import {MIN_SAMPLE} from './intelligence/analytics';
import {DAY,validDate} from './intelligence/evidence';

export type Breakdown='industry'|'opening'|'afterMiss'|'hedging';
export type OutcomeWindow=14|30|90;
export type Outcomes={
 label:string; companies:number; conversations:number; bookings:number; onboarding:number; trades:number;
 priced:number; annualEstimate:number|null;
};
type Metric='trades'|'onboarding'|'bookings'|'conversations';
type Event={at:number;day:string;channel?:string;code?:string;stage?:string};
const channels={call:'Call',email:'Email',linkedin:'LinkedIn'};
const shift=(day:string,n:number)=>new Date(Date.parse(day+'T00:00Z')+n*DAY).toISOString().slice(0,10);
const blank=(label:string):Outcomes=>({label,companies:0,conversations:0,bookings:0,onboarding:0,trades:0,priced:0,annualEstimate:null});
const metrics:[Metric,string][]=[['trades','first trades'],['onboarding','onboarding starts'],['bookings','bookings'],['conversations','substantive calls']];
export const flagged=(value:object)=>{
 const item=value as {demo?:boolean;synthetic?:boolean;source?:string};
 return item.demo===true||item.synthetic===true||['demo','synthetic'].includes(item.source||'');
};
export function example(l:Lead){
 // Settings can add these two demo records to a real workspace without marking the entire workspace as a demo.
 return flagged(l)||l.contacts.some(c=>c.methods.some(m=>m.kind==='email'&&
  ['alex@northstar.example','jordan@meridian.example'].includes(m.value.toLowerCase())));
}

// Keep enterprise groups distinct. Withhold duplicate identities instead of
// attributing outcomes or exposure from one record to an uncertain match.
export function conflicts(leads:Lead[]){
 const seen=new Map<string,string>(),excluded=new Set<string>();
 function register(key:string,id:string){
  const other=seen.get(key);
  if(other)excluded.add(other).add(id);
  else seen.set(key,id);
 }
 const domains=new Map<string,{ids:string[];missing:boolean}>();
 for(const lead of leads){
  register('id:'+lead.id,lead.id);
  const num=(lead.companyNumber||'').replace(/\s/g,'').toUpperCase();
  const valid=/^(?:\d{8}|[A-Z]{2}\d{6}|R\d{7})$/.test(num)&&num!=='00000000';
  if(valid)register('uk:'+num,lead.id);
  const name=companyIdentity(lead.company),host=companyDomain(lead.companyDomain);
  if(!name||!host)continue;
  const key=name+'@'+host,group=domains.get(key)||{ids:[],missing:false};
  group.ids.push(lead.id);group.missing||=!valid;
  domains.set(key,group);
 }
 for(const {ids,missing} of domains.values())if(missing&&ids.length>1)ids.forEach(id=>excluded.add(id));
 return excluded;
}

// A current, partial projection. The workspace has no settlement/revenue ledger.
// Ignore unconfirmed amounts, assumed defaults, one-offs and overlapping flows.
function estimate(s:State,l:Lead):number|null{
 if(l.status!=='Active'||l.leadPool==='reserve'||core.STAGES.indexOf(l.stage)<1||l.stage==='First Trade')return null;
 const ids=new Set<string>(),pairs=new Set<string>();
 const flows=l.fx.flows.filter(f=>{
  const pair=(f.pair||'').trim().toUpperCase(),currencies=pair.split(/\s*\/\s*/);
  if(f.confidence!=='confirmed'||!validFxPair(pair)||!currencies.includes(f.currency)||
    !['buy','sell'].includes(f.direction)||!['weekly','monthly','quarterly','annual'].includes(f.period)||
    !(Number.isFinite(Number(f.amount))&&Number(f.amount)>0)||
    !(Number(f.addressablePct)>0&&Number(f.addressablePct)<=100&&Number(f.marginBps)>0&&Number(f.marginBps)<=10000)||
    (f.currency!=='GBP'&&!(Number.isFinite(Number(f.gbpAnnualEquivalent))&&Number(f.gbpAnnualEquivalent)>0)))return false;
  const key=currencies.sort().join('/');
  if(!f.id||ids.has(f.id)||pairs.has(key))return false;
  ids.add(f.id);pairs.add(key);
  return true;
 });
 const amount=core.potentialForLead({...l,fx:{...l.fx,flows}},s.settings).revenue;
 return Number.isFinite(amount)&&amount>0?amount:null;
}

// Restrict this comparison to information on file at the first touch.
// Later FX discovery or backfilled reports can reflect the outcome itself.
function hedgingAtOpening(s:State,l:Lead,first:Event){
 const saved=callPreparation(s,l),hedge=saved?.hedging;
 if(!saved?.importedAt||!/^\d{4}-\d\d-\d\dT/.test(saved.importedAt)||
    !validDate(saved.importedAt.slice(0,10))||!(Date.parse(saved.importedAt)<=first.at)||
    !validHedgeEvidence(hedge)||hedge.date>first.day||hedge.status==='unclear')return 'Unclassified';
 return {yes:'Company reported',no:'Explicitly no',group:'Group only',natural:'Natural offset'}[hedge.status];
}

function history(s:State,now:Date){
 const tasks=new Map(s.tasks.map(t=>[t.id,t]));
 const seen=new Set<string>(),completed=new Set<string>(),groups=new Map<string,Event[]>();
 // Stable in time even after a restore that changes array order.
 const ordered=s.activities.filter(a=>a.id&&a.leadId&&!flagged(a)&&['Call','Task','Pipeline'].includes(a.type)&&
   typeof a.at==='string'&&validDate(a.at.slice(0,10))&&Date.parse(a.at)<=+now)
  .sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
 for(const a of ordered){
  if(seen.has(a.id))continue;
  const at=Date.parse(a.at),day=ukCallDate(new Date(at));
  let event:Event;
  if(a.type==='Pipeline'){
   if(!advance(a))continue;
   event={at,day,stage:a.newStage};
  }else{
   const task=a.taskId?tasks.get(a.taskId):undefined;
   if(task&&(completed.has(task.id)||flagged(task)))continue;
   const result=touch(a,task);
   if(!result)continue;
   if(task)completed.add(task.id);
   event={at,day,channel:channels[result.channel],code:result.code};
  }
  seen.add(a.id);
  const group=groups.get(a.leadId!)||[];
  group.push(event);
  groups.set(a.leadId!,group);
 }
 return groups;
}
export function advance(a:Activity){
 const to=core.STAGES.indexOf(a.newStage||''),from=core.STAGES.indexOf(a.oldStage||'');
 return to>0&&(!a.oldStage||(from>=0&&to>from));
}

// Use the first logged attempt and a fixed, completed observation window.
// For a missed opening call the clock starts at the first follow-up. Later
// activity must never decide which channel gets credit for an earlier booking.
export function revenueIntelligence(s:State,now:Date,days:OutcomeWindow=30,by:Breakdown='industry'){
 const today=ukCallDate(now),start=shift(today,-180),end=shift(today,-days);
 const labels=new Map(industryOptions(s).map(o=>[o.id,o.label]));
 const leads=flagged(s.meta)?[]:s.leads.filter(l=>!example(l));
 const duplicates=conflicts(leads),events=history(s,now),groups=new Map<string,Outcomes>();
 const total=blank('All companies');
 let maturing=0,prior=0;
 for(const lead of leads){
  if(duplicates.has(lead.id))continue;
  const log=events.get(lead.id);
  if(!log)continue;
  const first=log.find(e=>e.channel);
  if(!first)continue;
  let entry=first;
  if(by==='afterMiss'){
   if(first.code!=='no_answer')continue;
   const second=log.find(e=>e.channel&&e.at>first.at);
   if(!second||second.day>shift(first.day,7))continue;
   entry=second;
  }
  if(entry.day<start)continue;
  if(entry.day>end){maturing++;continue}
  if(log.some(e=>e.stage&&e.at<entry.at)){prior++;continue}
  const label=by==='industry'?labels.get(industryForLead(s,lead))||'Unclassified':
   by==='hedging'?hedgingAtOpening(s,lead,first):entry.channel!;
  const group=groups.get(label)||blank(label);
  groups.set(label,group);
  const until=shift(entry.day,days),within=log.filter(e=>e.at>=entry.at&&e.day<until);
  const priced=estimate(s,lead);
  for(const row of [group,total]){
   row.companies++;
   row.conversations+=Number(within.some(e=>['connected','positive_response','meeting_booked'].includes(e.code||'')));
   row.bookings+=Number(within.some(e=>e.stage==='Meeting Booked'||e.code==='meeting_booked'));
   row.onboarding+=Number(within.some(e=>e.stage==='Onboarding'));
   row.trades+=Number(within.some(e=>e.stage==='First Trade'));
   if(priced!==null){row.priced++;row.annualEstimate=(row.annualEstimate??0)+priced}
  }
 }
 const rows=[...groups.values()].sort((a,b)=>b.companies-a.companies||a.label.localeCompare(b.label));
 return {start,end,days,by,rows,total,maturing,prior,duplicates:duplicates.size,minimum:MIN_SAMPLE,
  suggestion:comparison(rows,by)};
}

// Conservative separation screen using Wilson bounds. Descriptive only.
// Both groups need adequate company counts. Never optimise on a single deal.
export function bound(wins:number,n:number,sign:number){
 const p=wins/n,z=1.96;
 return (p+z*z/(2*n)+sign*z*Math.sqrt((p*(1-p)+z*z/(4*n))/n))/(1+z*z/n);
}
function comparison(rows:Outcomes[],by:Breakdown){
 const groups=rows.filter(r=>r.companies>=MIN_SAMPLE&&r.label!=='Unclassified');
 if(groups.length<2)return null;
 for(const [metric,label] of metrics){
  const sorted=groups.slice().sort((a,b)=>b[metric]/b.companies-a[metric]/a.companies);
  const first=sorted[0],next=sorted[1];
  if(first[metric]<3||bound(first[metric],first.companies,-1)<=Math.max(...sorted.slice(1).map(r=>bound(r[metric],r.companies,1))))continue;
  const action=by==='hedging'?'Check whether similar companies have the same needs before prioritising them.':
   by==='industry'?'Review the buyer needs in this industry before choosing similar companies.':
   by==='opening'?'Test that opening channel with a comparable group of eligible companies.':
   'Test that follow-up channel where the buyer’s instructions and cadence allow it.';
  return first.label+' recorded '+label+' at '+first[metric]+' of '+first.companies+' companies, compared with '+
   next[metric]+' of '+next.companies+' for '+next.label+'. '+action;
 }
 return null;
}
