import type {Lead,State,Task} from '../types';
import type {Decision} from './intelligence/types';
import {core} from './core';

import {INDUSTRY_OPTIONS,presetForLabel,researchedIndustry,type IndustryOption} from './industryCategories';
export {INDUSTRY_OPTIONS,inferredIndustry,type IndustryOption} from './industryCategories';

const presets=new Set(INDUSTRY_OPTIONS.map(option=>option.id));
export type IndustryFocusConfig={enabled:boolean;category:string;customCategories:string[]};

function validLabel(value:unknown):value is string {
 return typeof value==='string'&&value.trim().length>=2&&value.trim().length<=48&&/^[\p{L}\p{N}][\p{L}\p{N} &/()'.-]*$/u.test(value.trim());
}
function customId(value:string){return 'custom:'+value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')}
export function industryOptions(s:State):IndustryOption[]{
 const {customCategories}=industryFocusConfig(s);
 return [...INDUSTRY_OPTIONS,...customCategories.filter(label=>!presetForLabel(label)).map(label=>({id:customId(label),label}))];
}
function savedCategory(id:unknown,customCategories:string[]):string|undefined{
 if(typeof id!=='string')return;
 if(presets.has(id))return id;
 const label=customCategories.find(name=>customId(name)===id);
 return label?(presetForLabel(label)||id):undefined;
}
export function industryFocusConfig(s:State):IndustryFocusConfig {
 const raw=s.meta?.industryFocus;
 const v=(raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{}) as Record<string,unknown>;
 const customCategories=Array.isArray(v.customCategories)?[...new Set(v.customCategories.filter(validLabel).map(x=>x.trim()))].slice(0,30):[];
 return {enabled:v.enabled===true,category:savedCategory(v.category,customCategories)||'recruitment',customCategories};
}
export function setIndustryFocus(s:State,change:Partial<Pick<IndustryFocusConfig,'enabled'|'category'>>){
 const c=industryFocusConfig(s);
 const next={...c,...change};
 if(!industryOptions(s).some(o=>o.id===next.category))throw Error('Choose an available industry.');
 s.meta={...s.meta,industryFocus:next};
 return next;
}
export function addIndustryCategory(s:State,label:string){
 if(!validLabel(label))throw Error('Use a short industry name (2–48 characters).');
 const c=industryFocusConfig(s),name=label.trim(),id=customId(name);
 if(presetForLabel(name)||c.customCategories.some(label=>customId(label)===id))throw Error('Industry category already exists.');
 if(c.customCategories.length>=30)throw Error('Maximum 30 custom industry categories.');
 s.meta={...s.meta,industryFocus:{...c,customCategories:[...c.customCategories,name]}};
 return id;
}
export function industryForLead(s:State,l:Lead):string {
 if(l.industryCategory){
  if(presets.has(l.industryCategory))return l.industryCategory;
  const override=savedCategory(l.industryCategory,industryFocusConfig(s).customCategories);
  if(override)return override;
 }
 return researchedIndustry(l.standardisedIndustry||'',l.sector||'');
}
export function industryLabel(s:State,category:string){
 return industryOptions(s).find(o=>o.id===category)?.label||'Unclassified';
}
export function setLeadIndustry(s:State,leadId:string,category:string){
 const l=s.leads.find(x=>x.id===leadId);
 if(!l)throw Error('Prospect no longer exists.');
 if(category!==''&&!industryOptions(s).some(o=>o.id===category))throw Error('Choose an available industry.');
 // Explicit blank returns to deterministic sector classification. All other choices are manual overrides.
 l.industryCategory=category||undefined;
 return l;
}
export function isProtectedIndustryTask(t:Task){
 return t.isCommitment||t.type==='callback'||t.type==='meeting';
}
export function industryAllowsTask(s:State,t:Task){
 const c=industryFocusConfig(s);
 if(!c.enabled||isProtectedIndustryTask(t))return true;
 // A generic lead-generation/admin suggestion has no attributable industry. It must not silently break a focused prospecting session.
 if(!t.leadId)return false;
 const lead=s.leads.find(l=>l.id===t.leadId);
 return !!lead&&industryForLead(s,lead)===c.category;
}
export function filteredIndustryTasks(s:State,tasks:Task[]):Task[]{
 const config=industryFocusConfig(s);
 if(!config.enabled)return tasks;
 const ids=new Set(s.leads.filter(l=>industryForLead(s,l)===config.category).map(l=>l.id));
 return tasks.filter(t=>isProtectedIndustryTask(t)||!!t.leadId&&ids.has(t.leadId));
}
export function industryLegacyNext(s:State,callBlock:boolean):Task|null {
 if(!industryFocusConfig(s).enabled)return core.nextTask(s,{callBlock}) as Task|null;
 const due=filteredIndustryTasks(s,core.due(s) as Task[]);
 if(due[0]&&isProtectedIndustryTask(due[0]))return due[0];
 return (callBlock?due.find(t=>['call','callback'].includes(t.type)):due[0])||null;
}
export function filterIndustryDecision(s:State,d:Decision):Decision {
 if(!industryFocusConfig(s).enabled)return d;
 const allowed=new Set(filteredIndustryTasks(s,d.recommendations.map(r=>r.task)).map(t=>t.id));
 return {...d,recommendations:d.recommendations.filter(r=>allowed.has(r.task.id))};
}
export function isCallable(s:State,l:Lead){
 return l.contacts.some(c=>core.canContact(c)&&!core.isSuppressed(s,l,c)&&!!core.anyPhone(c));
}
export function industryReserveSupply(s:State,category:string){
 const reserve=s.leads.filter(l=>l.leadPool==='reserve'&&industryForLead(s,l)===category);
 const eligible=reserve.filter(l=>!core.reserveEligibility(s,l,s.settings.reserveMinScore??60));
 return {eligible:eligible.length,eligibleCallable:eligible.filter(l=>isCallable(s,l)).length};
}
