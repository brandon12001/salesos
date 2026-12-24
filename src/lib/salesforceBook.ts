import type {State,Lead} from '../types';
import {companyIdentity} from './seniorRoles';
import {opportunityEvidence} from './workQueues';
import {protectedTask} from './intelligence/evidence';
import {emailModeData} from './emailMode';
import {emailMergeData} from './emailMerge';

export type BookRow={
 id:string; company:string; name:string; stage:string;
 email?:string; phone?:string; mobile?:string; title?:string; registration?:string; activity?:string;
 leadId?:string; contactId?:string
};
type Entry={at:string;reason:string};
type Book={version:1;asOf:string;owned:BookRow[];returned:BookRow[];
 archived:Record<string,Entry>;review:Record<string,string>;restored?:Record<string,string>};

export function getBook(state:State):Book {
 const m=state.meta.salesforceBook as Book|undefined;
 if(!m)return {version:1,asOf:'',owned:[],returned:[],archived:{},review:Object.fromEntries(state.leads.map(l=>[l.id,'No ownership snapshot yet. Check My Leads before archiving.']))};
 if(m.version!==1||!Array.isArray(m.owned)||!Array.isArray(m.returned)||!m.archived||!m.review)
  throw Error('The saved ownership list is incompatible. Keep the existing workspace and check its version.');
 const linked=new Set(m.owned.map(r=>r.leadId));
 const pending=state.leads.filter(l=>!linked.has(l.id)&&!m.archived[l.id]&&!m.review[l.id]);
 if(!pending.length)return m;
 return {...m,review:{...m.review,...Object.fromEntries(pending.map(l=>[l.id,'No confirmed match in the current My Leads list.']))}};
}

const headers=['Lead ID','Company','Name','Lead Status','Email','Phone','Mobile','Title','Registration','Last Activity'];
const fields=['id','company','name','stage','email','phone','mobile','title','registration','activity'] as const;
const clean=(v:unknown)=>typeof v==='string'?v.trim().replace(/\s+/g,' '):'';
const norm=(v:unknown)=>clean(v).toLowerCase();
const reg=(v:unknown)=>clean(v).toUpperCase().replace(/\s+/g,'');
const valid=(id:string)=>/^00Q[A-Za-z0-9]{15}$/.test(id);
function checkedRows(rows:BookRow[],expected:number){
 if(!Number.isSafeInteger(expected)||expected<1||expected>10000||rows.length!==expected)
  throw Error('The row count must match the full My Leads count. Load all rows first.');
 const seen=new Set<string>();
 return rows.map((r,i)=>{
  // Never consume a pasted SalesOS link or decision. Rebuild all links from this workspace.
  const out:BookRow={id:'',company:'',name:'',stage:''};
  for(const key of fields){
   const v=clean(r[key]);
   if(v.length>350||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v))throw Error('Unexpected data on row '+(i+2));
   if(v)out[key]=v;
  }
  if(!valid(out.id)||!out.company||!out.stage)throw Error('Check the 18-character Salesforce lead ID, company and status on row '+(i+2));
  if(seen.has(out.id))throw Error('The same Salesforce ID appears twice. Check row '+(i+2));
  seen.add(out.id);
  return out;
 });
}
export function parseBook(raw:string):BookRow[]{
 const lines=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n');
 const columns=lines.shift()!.split('\t').map(norm);
 if(columns.length<4||columns.length>fields.length||columns.some((c,i)=>c!==norm(headers[i])))throw Error('Use the displayed header, starting with Lead ID, Company, Name and Lead Status.');
 const rows=lines.map((line,i)=>{
  const cells=line.split('\t');
  if(cells.length<4||cells.length>columns.length)throw Error('Check the columns on row '+(i+2));
  return Object.fromEntries(cells.map((value,k)=>[fields[k],value.trim()])) as BookRow;
 });
 return checkedRows(rows,rows.length);
}

export function protectedReason(s:State,l:Lead,now=new Date()){
 if(s.tasks.some(t=>t.leadId===l.id&&t.status==='pending'&&(protectedTask(t)||t.type==='deal'||t.origin==='opportunity'||t.origin==='callback_retry')))
  return 'Check the promised callback, meeting or deal task first.';
 if(l.stage!=='Prospecting'||(l.readiness??0)>=3||opportunityEvidence(s,l,now))
  return 'Review the recorded buyer interest or pipeline work first.';
 if(l.status==='Negative Nurture'&&l.nurtureUntil)return 'Keep the dated nurture review.';
 if(emailModeData(s).rows.some(r=>r.opened?.leadId===l.id&&!r.sentAt)||
    emailMergeData(s).batches.some(b=>!b.closedAt&&b.rows.some(r=>r.leadId===l.id&&r.status==='pending')))
  return 'Resolve the open draft or prepared email batch first.';
 return '';
}

function linkRows(s:State,previous:Book,rows:BookRow[]){
 const old=new Map([...previous.returned,...previous.owned].map(r=>[r.id,r]));
 const byId=new Map(s.leads.map(l=>[l.id,l]));
 const byReg=new Map<string,Lead[]>(),byCompany=new Map<string,Lead[]>(),byEmail=new Map<string,Lead[]>();
 function index(map:Map<string,Lead[]>,key:string,l:Lead){
  if(key)map.set(key,[...new Set([...(map.get(key)||[]),l])]);
 }
 for(const l of s.leads){
  index(byReg,reg(l.companyNumber),l);
  index(byCompany,companyIdentity(l.company),l);
  for(const c of l.contacts)for(const m of c.methods)if(m.kind==='email')index(byEmail,norm(m.value),l);
 }
 const ambiguous=new Set<string>();
 const linked=rows.map(row=>{
  const prior=old.get(row.id);
  const priorLead=prior?.leadId&&byId.get(prior.leadId);
  const number=reg(row.registration),identity=companyIdentity(row.company);
  const names=byCompany.get(identity)||[],numbers=byReg.get(number)||[],addresses=byEmail.get(norm(row.email))||[];
  const possible=new Set([...numbers,...names,...addresses,...(priorLead?[priorLead]:[])]);
  const l=possible.size===1?[...possible][0]:null;
  const samePerson=l&&addresses.length===1&&norm(row.name)&&l.contacts.some(c=>norm(c.name)===norm(row.name)&&c.methods.some(m=>m.kind==='email'&&norm(m.value)===norm(row.email)));
  if(!l||number&&reg(l.companyNumber)&&reg(l.companyNumber)!==number||(!numbers.length&&!priorLead&&(!names.length||identity.length<4)&&!samePerson)){
   for(const candidate of possible)ambiguous.add(candidate.id);
   return row;
  }
  const people=l.contacts.filter(c=>norm(row.name)&&norm(c.name)===norm(row.name));
  const email=l.contacts.filter(c=>row.email&&c.methods.some(m=>m.kind==='email'&&norm(m.value)===norm(row.email)));
  const matches=row.name&&row.email&&email.length?people.filter(c=>email.includes(c)):people;
  return {...row,leadId:l.id,...(matches.length===1?{contactId:matches[0].id}:{})};
 });
 return {linked,ambiguous};
}

function planBook(s:State,input:BookRow[],expected:number,now:Date){
 const old=getBook(s),cleaned=checkedRows(input,expected);
 const {linked:owned,ambiguous}=linkRows(s,old,cleaned);
 const ids=new Set(owned.map(r=>r.id));
 const removed=old.owned.filter(r=>!ids.has(r.id));
 if(old.owned.length&&removed.length>old.owned.length*0.5)
  throw Error('More than half the old list is missing. Check owner, filters and the full list before applying.');
 const former=new Map([...old.returned,...removed].filter(r=>!ids.has(r.id)).map(r=>[r.id,r]));
 const returned=linkRows(s,old,[...former.values()].map(({leadId:_,contactId:__,...row})=>row)).linked;
 const present=new Set(owned.map(r=>r.leadId).filter(Boolean));
 const absent=new Set(returned.map(r=>r.leadId).filter(Boolean));
 const currentNames=new Set(owned.map(r=>companyIdentity(r.company)).filter(Boolean));
 const archived={...old.archived},review:Book['review']={},restored={...old.restored};
 let toArchive=0,kept=0;
 for(const l of s.leads){
  if(present.has(l.id)){
   delete restored[l.id];
   // Reappearance never reopens old work or overrides an opt-out.
   if(archived[l.id])archived[l.id]={...archived[l.id],reason:'Back in My Leads. Review and restore manually.'};
   continue;
  }
  if(archived[l.id])continue;
  const protection=protectedReason(s,l,now);
  if(protection){review[l.id]=protection;kept++;continue}
  if(ambiguous.has(l.id)||currentNames.has(companyIdentity(l.company))){
   review[l.id]='Conflicting company or contact details. Verify identity.';continue;
  }
  if(absent.has(l.id)&&!restored[l.id]){
   archived[l.id]={at:now.toISOString(),reason:'No remaining owned Salesforce lead for this previously linked company.'};toArchive++;
  }else review[l.id]=restored[l.id]?'Restored manually. Check ownership before outreach.':'No confirmed match in My Leads. Check the company or trading name.';
 }
 const book:Book={version:1,asOf:now.toISOString(),owned,returned,archived,review,restored};
 const matched=owned.filter(r=>r.leadId).length;
 return {book,summary:{matched,unlinked:owned.length-matched,toArchive,toReview:Object.keys(review).length,protected:kept,removed:removed.length}};
}
export function previewBook(s:State,rows:BookRow[],expected:number,now=new Date()){
 return planBook(s,rows,expected,now).summary;
}
export function applyBook(s:State,rows:BookRow[],expected:number,now=new Date()){
 const {book,summary}=planBook(s,rows,expected,now);
 s.meta.salesforceBook=book;
 return summary;
}
export function archiveCompany(s:State,id:string,now=new Date()){
 const book=getBook(s),lead=s.leads.find(l=>l.id===id);
 if(!lead||book.archived[id]||!book.review[id]||book.owned.some(r=>r.leadId===id))throw Error('Check this company in the current ownership review before archiving.');
 const problem=protectedReason(s,lead,now);
 if(problem)throw Error(problem);
 book.archived[id]={at:now.toISOString(),reason:'Manually archived after reviewing Salesforce ownership.'};
 delete book.review[id];
 delete book.restored?.[id];
 s.meta.salesforceBook=book;
}
export function restoreCompany(s:State,id:string,now=new Date()){
 const book=getBook(s);
 if(!book.archived[id]||!s.leads.some(l=>l.id===id))throw Error('Refresh the Graveyard before restoring.');
 s.meta.salesforceBook=book;
 delete book.archived[id];
 if(!book.owned.some(r=>r.leadId===id)){
  book.restored={...book.restored,[id]:now.toISOString()};
  book.review[id]='Restored manually. Check ownership before outreach.';
 }
}
