import type {Lead,State,Task} from '../types';
import {core} from './core';
import {touch} from './bookCoverage';
import {ukCallDate} from './callLogImport';
import {routine} from './callLearning';
import {isColdProspectingCall} from './callPreparation';
import {MIN_SAMPLE} from './intelligence/analytics';
import {DAY,protectedTask,validDate} from './intelligence/evidence';
import {bound,conflicts,example,flagged} from './revenueIntelligence';

// Keep the tested wording stable across weeks and saved workspaces.
export const questions={
 timing:{title:'Next payment',text:'When do you next expect to make or receive a payment in another currency?'},
 authority:{title:'Decision-maker',text:'Who decides which provider you use for foreign exchange?'},
 flow:{title:'Currency flow',text:'Which currencies, if any, do you regularly buy or sell?'},
 next:{title:'Next step',text:'If a comparison would help, when would you like to look at one?'}
};
export type Question=keyof typeof questions;
type Arm='usual'|'test';
type Sample={lead:string;contact:string;activity:string;interested:boolean};
type Period={start:string;end:string};
type Trial={id:string;question:Question;periods:Period[];samples:Sample[]};
type Score={companies:number;positive:number;booked:number;callbacks:number};
type Summary={question:Question;baseline:Question|null;start:string;end:string;usual:Score;test:Score;adopted:boolean;stopped:boolean};
type Learning={version:1;default:Question|null;trial:Trial|null;history:Summary[]};
export type Ticket={id:string;lead:string;contact:string;task:string;arm:Arm};
export type Change={kind:'start';question:Question}|{kind:'extend'|'finish'|'adopt'|'reset'};
export type SaveLearning=(fn:(s:State)=>void)=>void;

const validQuestion=(q:unknown):q is Question=>typeof q==='string'&&Object.hasOwn(questions,q);
const validScore=(r:Score)=>r&&[r.companies,r.positive,r.booked,r.callbacks].every(n=>Number.isSafeInteger(n)&&n>=0)&&
 r.positive+r.callbacks<=r.companies&&r.booked<=r.positive;
function validPeriod(p:Period,i:number,list:Period[]){
 if(!p||typeof p.start!=='string'||!Number.isFinite(Date.parse(p.start))||!validDate(p.end))return false;
 const start=new Date(p.start);
 return p.start===start.toISOString()&&week(start).end===p.end&&(!i||ukCallDate(start)>list[i-1].end);
}
const empty=():Learning=>({version:1,default:null,trial:null,history:[]});
function settings(s:State):Learning|null{
 const v=s.meta.weeklyLearning as Learning|undefined;
 if(v===undefined)return empty();
 if(!v||v.version!==1||(v.default!==null&&!validQuestion(v.default))||
  !Array.isArray(v.history)||!v.history.every(h=>h&&validQuestion(h.question)&&validScore(h.usual)&&validScore(h.test)&&
    (h.baseline===null||validQuestion(h.baseline))&&validDate(h.start)&&validDate(h.end)&&h.start<=h.end&&
    typeof h.adopted==='boolean'&&typeof h.stopped==='boolean'&&!(h.stopped&&h.adopted)))return null;
 const r=v.trial;
 if(r===null)return v;
 if(!r||typeof r.id!=='string'||!r.id||!validQuestion(r.question)||r.question===v.default||
  !Array.isArray(r.periods)||!r.periods.length||!r.periods.every(validPeriod)||
  !Array.isArray(r.samples)||!r.samples.every(x=>x&&typeof x.lead==='string'&&typeof x.contact==='string'&&
   typeof x.activity==='string'&&typeof x.interested==='boolean'))return null;
 return v;
}
const week=(now:Date):Period=>({start:now.toISOString(),end:new Date(Date.parse(ukCallDate(now))+6*DAY).toISOString().slice(0,10)});
const inPeriod=(p:Period,at:Date)=>Number.isFinite(+at)&&Date.parse(p.start)<=+at&&ukCallDate(at)<=p.end;
const active=(r:Trial,now:Date)=>inPeriod(r.periods[r.periods.length-1],now);
// Random trial ID + stable company ID. A retry or second contact cannot switch arms.
function arm(trial:Trial,id:string):Arm{
 let n=0;
 for(const c of trial.id+'|'+id)n=Math.imul(n^c.charCodeAt(0),16777619);
 n=Math.imul(n^(n>>>16),0x45d9f3b);
 return n<0?'usual':'test';
}

// Focus has already applied its live route, ownership, due-time and session gates.
// Do not replace a human objective, buyer commitment, callback retry or warm call.
export function routineQuestion(s:State,l:Lead,t:Task){
 return !!t.contactId&&l.id===t.leadId&&t.status==='pending'&&l.status==='Active'&&l.leadPool==='active'&&
  routine(t)&&isColdProspectingCall(s,l,t)&&!core.commercialProtectedLead(s,l)&&
  l.contacts.filter(c=>c.id===t.contactId).length===1&&
  !s.tasks.some(other=>other.leadId===l.id&&other.status==='pending'&&(protectedTask(other)||
   other.type==='deal'||['opportunity','callback_retry'].includes(other.origin)))&&
  !flagged(s.meta)&&!flagged(t)&&!example(l);
}

export function focusQuestion(s:State,l:Lead,t:Task,now:Date):{text?:string;ticket?:Ticket}{
 const v=settings(s);
 if(!v||(!v.trial&&!v.default)||!routineQuestion(s,l,t)||conflicts(s.leads).has(l.id))return {};
 const r=v.trial;
 if(!r||!active(r,now)||r.samples.some(x=>x.lead===l.id))return v.default?{text:questions[v.default].text}:{};
 const group=arm(r,l.id),key=group==='test'?r.question:v.default;
 return {text:key?questions[key].text:undefined,ticket:{id:r.id,lead:l.id,contact:t.contactId!,task:t.id,arm:group}};
}

const conversations=new Set(['connected','positive_response','meeting_booked','callback','negative_nurture','closed_lost','disqualified','optout']);
// Only submitted call logs can enroll a company. Keep identifiers in the trial
// until it closes. No copies of notes, contact details or new activity records.
export function recordDiscussion(s:State,before:State,preview:Task,task:Task,ticket:Ticket,interested:boolean,now:Date){
 const r=settings(s)?.trial,lead=before.leads.find(l=>l.id===ticket.lead);
 if(!r||r.id!==ticket.id||!lead||ticket.task!==preview.id||ticket.contact!==preview.contactId||
  task.leadId!==ticket.lead||task.contactId!==ticket.contact||r.samples.some(x=>x.lead===ticket.lead))return;
 const generated=preview.origin==='intelligence'&&preview.id.startsWith('intelligence:')&&
  task.dedupeKey===preview.id&&!before.tasks.some(t=>t.id===task.id);
 if(!routine(task)||(!generated&&task.id!==preview.id))return;
 const fresh=focusQuestion(before,lead,preview,now).ticket;
 if(!fresh||fresh.arm!==ticket.arm||fresh.id!==ticket.id)return;
 const a=s.activities.slice(before.activities.length).find(a=>a.type==='Call'&&a.taskId===task.id);
 if(!a?.id||a.contactId!==ticket.contact||a.leadId!==ticket.lead||flagged(a)||!inPeriod(r.periods[r.periods.length-1],new Date(a.at)))return;
 const code=touch(a,task)?.code;
 if(!code||!conversations.has(code)||a.answered===false)return;
 r.samples.push({lead:ticket.lead,contact:ticket.contact,activity:a.id,interested:interested&&code==='connected'});
}
const blank=():Score=>({companies:0,positive:0,booked:0,callbacks:0});
function unique<T extends {id:string}>(rows:T[]){
 const byId=new Map<string,T|null>();
 for(const row of rows)byId.set(row.id,byId.has(row.id)?null:row);
 return byId;
}
function results(s:State,r:Trial,now:Date){
 const scores={usual:blank(),test:blank()};
 const leads=new Map(s.leads.map(l=>[l.id,l])),seen=conflicts(s.leads);
 const activities=unique(s.activities),tasks=unique(s.tasks);
 for(const x of r.samples){
  const l=leads.get(x.lead),a=activities.get(x.activity),t=a?.taskId?tasks.get(a.taskId):undefined;
  if(!l||seen.has(l.id)||example(l)||flagged(s.meta)||!a||flagged(a)||!t||flagged(t)||!routine(t)||
    l.contacts.filter(c=>c.id===x.contact).length!==1||a.leadId!==l.id||x.contact!==a.contactId||t.contactId!==x.contact||a.answered===false||
    Date.parse(a.at)>+now||!r.periods.some(p=>inPeriod(p,new Date(a.at))))continue;
  const code=touch(a,t)?.code;
  if(!code||!conversations.has(code))continue;
  seen.add(l.id);
  const row=scores[arm(r,l.id)];
  row.companies++;
  row.positive+=Number(code==='meeting_booked'||code==='positive_response'||(code==='connected'&&x.interested));
  row.booked+=Number(code==='meeting_booked');
  row.callbacks+=Number(code==='callback');
 }
 const {usual:a,test:b}=scores;
 const enough=Math.min(a.companies,b.companies)>=MIN_SAMPLE;
 const ahead=(u:Score,v:Score)=>enough&&u.positive>=3&&bound(u.positive,u.companies,-1)>bound(v.positive,v.companies,1);
 const winner:Arm|null=ahead(b,a)?'test':ahead(a,b)?'usual':null;
 // Before the start (for example a device clock moved backwards), never
 // offer a winner or a new overlapping period.
 const running=ukCallDate(now)<=r.periods[r.periods.length-1].end;
 return {...scores,running,enough,winner:running?null:winner,question:r.question,weeks:r.periods.length,
  start:ukCallDate(new Date(r.periods[0].start)),end:r.periods[r.periods.length-1].end,
  excluded:r.samples.length-a.companies-b.companies};
}

export function learningReport(s:State,now:Date){
 const v=settings(s);
 if(!v)return null;
 const report=v.trial?results(s,v.trial,now):null;
 return {report,baseline:v.default,history:v.history,minimum:MIN_SAMPLE,until:week(now).end,
  stamp:JSON.stringify([v,report,ukCallDate(now)])};
}
export function changeLearning(s:State,expected:string,change:Change,now:Date){
 const v=settings(s),view=learningReport(s,now);
 if(!view||!v||view.stamp!==expected)throw Error('The review has changed. Check the latest results first.');
 const r=v.trial,m=view.report;
 if(r&&+now<Date.parse(r.periods[r.periods.length-1].start))throw Error('Check your device clock. The test start is in the future.');
 if(!r&&change.kind==='start'&&validQuestion(change.question)&&change.question!==v.default){
  v.trial={id:crypto.randomUUID(),question:change.question,periods:[week(now)],samples:[]};
 }else if(!r&&change.kind==='reset'&&v.default){
  v.default=null;
 }else if(r&&m&&!m.running&&!m.winner&&change.kind==='extend'){
  r.periods.push(week(now));
 }else if(r&&m&&(change.kind==='finish'||(change.kind==='adopt'&&m.winner==='test'))){
  const adopted=change.kind==='adopt',today=ukCallDate(now);
  v.history.unshift({question:r.question,baseline:v.default,start:m.start,end:m.running?today:m.end,
   usual:m.usual,test:m.test,stopped:m.running,adopted});
  if(adopted)v.default=r.question;
  v.trial=null;
 }else throw Error('That choice is unavailable for this review.');
 s.meta.weeklyLearning=v;
}
