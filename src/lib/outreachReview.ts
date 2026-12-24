import type {Contact,Lead,State} from '../types';
import {contactAllowed,suppressed} from './intelligence/eligibility';
import {dateAge,localDate} from './intelligence/evidence';
import {readFindings,type Finding,type ResearchRow} from './dailyResearch';

export type Check={leadId:string;contactId?:string;finding:Finding;hard:boolean;stamp:string};
export type Decision={stamp:string;date:string;note:string;action:'verified'|'pause'};
type Log={version:1;checks:Decision[];owners:{leadId:string;contactId:string;date:string;note:string;confirmed:boolean}[]};
export function reviewLog(s:State):Log{
 const value=s.meta.outreachReviews as Log|undefined;
 return value?.version===1&&Array.isArray(value.checks)&&Array.isArray(value.owners)?value:{version:1,checks:[],owners:[]};
}
function writable(s:State){
 const log=reviewLog(s);
 if(s.meta.outreachReviews!==undefined&&log!==s.meta.outreachReviews)throw Error('Refresh the workspace to review this record.');
 s.meta.outreachReviews=log;
 return log;
}
const serious=/\b(?:deceased|died|passed away|death|dissolved|do not (?:call|contact)|opted out)\b/i;
export function researchChecks(lead:Lead,row:ResearchRow|undefined,now:Date):Check[]{
 const checks:Check[]=[];
 for(const f of readFindings(lead,row,now)){
  if(!f.review&&f.kind!=='warning')continue;
  const contact=f.contactId?lead.contacts.find(c=>c.id===f.contactId):undefined;
  if(f.contactId&&!contact)continue;
  const stamp=JSON.stringify([lead.id,lead.company,lead.companyNumber||'',lead.companyDomain||'',
   f.contactId,contact?.name,contact?.title,f.kind,f.fact,f.url,f.date]);
  checks.push({leadId:lead.id,contactId:f.contactId,stamp,finding:f,hard:serious.test(f.fact)});
 }
 return checks;
}
export function verified(d:Decision|undefined,now:Date){
 const age=d&&typeof d.date==='string'?dateAge(d.date,now):null;
 return d?.action==='verified'&&typeof d.note==='string'&&d.note.trim().length>=12&&age!==null&&age>=0&&age<30;
}
function evidence(raw:string){
 const note=raw.trim();
 if(note.length<12||note.length>500)throw Error('Record what you verified and the source in 12–500 characters.');
 return note;
}
export function decideCheck(s:State,row:ResearchRow|undefined,expected:Check,action:Decision['action'],raw:string,now:Date){
 const l=s.leads.find(x=>x.id===expected.leadId);
 const check=l&&researchChecks(l,row,now).find(c=>c.stamp===expected.stamp);
 if(!l||!check||suppressed(s,l)||!['verified','pause'].includes(action))throw Error('The company or evidence changed. Open the latest review.');
 if(action==='verified'&&check.hard)throw Error('This source requires correction before outreach.');
 const note=evidence(raw);
 writable(s).checks.unshift({stamp:check.stamp,action,date:localDate(now),note});
}
export function ownerStamp(l:Lead,c:Contact){
 return JSON.stringify([l.id,l.company,l.companyNumber,c.id,c.name,c.title,c.active,c.roleStatus,c.optedOut]);
}
// Only an explicit user confirmation can establish who owns FX. No points or sales progress.
export function recordOwner(s:State,leadId:string,contactId:string,expected:string,confirmed:boolean,raw:string,now:Date){
 const l=s.leads.find(x=>x.id===leadId),c=l?.contacts.find(x=>x.id===contactId);
 if(!l||!c||ownerStamp(l,c)!==expected||!contactAllowed(s,l,c)||l.status!=='Active'||l.crmClearance==='hold'||!c.name.trim())
  throw Error('Review the current contact before recording responsibility.');
 if(confirmed===(c.roleStatus==='decision_maker'))throw Error('Responsibility already changed.');
 const note=evidence(raw);
 writable(s).owners.unshift({leadId,contactId,date:localDate(now),note,confirmed});
 c.roleStatus=confirmed?'decision_maker':'unknown';
}
