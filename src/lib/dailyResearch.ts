import type {Lead,State} from '../types';
import {dateAge} from './intelligence/evidence';
import {contactAllowed,suppressed} from './intelligence/eligibility';
import {websiteUrl} from './companyResearch';
import {seniorRole} from './seniorRoles';

export type Finding={
 kind:'brief'|'registry'|'office'|'role'|'warning';
 date:string; fact:string; url:string; contactId?:string; question?:string; review?:boolean;
};
export type ResearchRow={
 lead_id:string; company:string; company_number:string; checked_on:string; people_checked_on:string|null; items:unknown[];
};
type Entity={id:string;company:string;companyNumber?:string};
const age=(date:string,now:Date)=>dateAge(date,now)??-1;
function supported(item:unknown,now:Date):item is Finding{
 if(!item||typeof item!=='object')return false;
 const f=item as Finding;
 if(!['brief','registry','office','role','warning'].includes(f.kind)||age(f.date,now)<0||
  typeof f.fact!=='string'||!f.fact.trim()||f.fact.length>360||
  typeof f.url!=='string'||!/^https:\/\//i.test(f.url)||!websiteUrl(f.url))return false;
 if(f.question!==undefined&&(typeof f.question!=='string'||f.question.length>200))return false;
 if(f.contactId!==undefined&&(typeof f.contactId!=='string'||!f.contactId))return false;
 if(['role','office'].includes(f.kind)&&!f.contactId)return false;
 if(['registry','brief'].includes(f.kind)&&f.contactId)return false;
 return true;
}

// Evidence is never merged into the editable document or used for scoring or readiness.
export function readFindings(entity:Entity,row:ResearchRow|undefined,now:Date){
 if(!row||row.lead_id!==entity.id||row.company!==entity.company||
    row.company_number!==(entity.companyNumber||'')||age(row.checked_on,now)<0||!Array.isArray(row.items))return [];
 const out:Finding[]=[],seen=new Set<string>();
 const sorted=row.items.filter(i=>supported(i,now)).sort((a,b)=>b.date.localeCompare(a.date));
 for(const f of sorted){
  const key=f.kind+'|'+(f.contactId||'');
  if(f.date>row.checked_on||seen.has(key))continue;
  if(f.kind==='registry'||f.kind==='office'){
   if(!/^(?:\d{8}|[A-Z]{2}\d{6}|R\d{7})$/.test(row.company_number))continue;
   if(f.url!=='https://find-and-update.company-information.service.gov.uk/company/'+row.company_number+(f.kind==='office'?'/officers':''))continue;
  }
  seen.add(key);out.push(f);
 }
 return out;
}

export function profile(state:State,lead:Lead,row:ResearchRow|undefined,now:Date){
 const excluded=suppressed(state,lead)||['Disqualified','Closed Lost'].includes(lead.status);
 const peopleAllowed=!excluded&&lead.status==='Active'&&lead.crmClearance!=='hold';
 const items=excluded?[]:readFindings(lead,row,now);
 const find=(kind:Finding['kind'],id?:string)=>items.find(f=>f.kind===kind&&f.contactId===id);
 const people=peopleAllowed?lead.contacts.filter(c=>contactAllowed(state,lead,c)).map(contact=>{
  const role=find('role',contact.id),office=find('office',contact.id),warning=find('warning',contact.id);
  const authority=contact.roleStatus==='decision_maker',target=seniorRole(contact.title);
  const roleAge=role?age(role.date,now):-1;
  return {contact,role,office,warning,target,authority,roleFresh:roleAge>=0&&roleAge<30};
 }):[];
 const brief=find('brief'),registry=find('registry'),warning=find('warning');
 const alert=warning||(registry?.review?registry:undefined);
 const flags=people.filter(p=>p.warning||p.role?.review||p.office?.review);
 const hasAlert=!!alert||!!flags.length;
 const companyFresh=!!brief&&age(brief.date,now)<30;
 const gap=excluded?'Research paused':alert?'Check the legal entity':flags.length?'Check the role change':
  !brief?'Find a business source':!companyFresh?'Refresh business evidence':
  !peopleAllowed?'Company research only':!people.length?'No eligible contact':
  !people.some(p=>p.roleFresh)?'Check current titles':
  !people.some(p=>p.authority)?'Confirm who owns FX':'Check the next payment window';
 return {lead,excluded,peopleAllowed,people,brief,registry,alert,flags,hasAlert,companyFresh,gap};
}
export type Profile=ReturnType<typeof profile>;
