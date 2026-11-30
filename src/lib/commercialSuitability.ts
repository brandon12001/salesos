import type {Lead,State} from '../types';
import {core} from './core';
import {localDate,validDate} from './intelligence/evidence';

export const COMMERCIAL_CLASSES=[{id:'confirmed',label:'Confirmed £1m+ FX'},{id:'likely',label:'Likely £1m+ FX'},{id:'below',label:'Below £1m FX'},{id:'unknown',label:'Insufficient evidence'}] as const;
export type CommercialClass=typeof COMMERCIAL_CLASSES[number]['id'];
export type CommercialInput={classification:CommercialClass;basis:'actual_fx'|'cross_border_operations'|'financial_indicator'|'unknown';annualFxGBP:string;evidence:string;source:string;sourceDate:string;financialReportingDate:string;reason:string;attested:boolean;researchHold:boolean;priority:number;override:'none'|'allow'|'exclude';overrideReason:string};
export type CommercialRecord=CommercialInput&{at:string};
type CommercialData={version:1;records:Record<string,CommercialRecord>;events:Array<{id:string;leadId:string;at:string;before:CommercialRecord|null;after:CommercialRecord}>};
function data(s:State):CommercialData{
 const d=s.meta.commercialSuitability as CommercialData|undefined;
 return d?.version===1&&d.records&&typeof d.records==='object'&&!Array.isArray(d.records)&&Array.isArray(d.events)?d:{version:1,records:{},events:[]};
}
export function commercialSuitability(s:State,l:Lead):CommercialRecord{
 return data(s).records[l.id]||{classification:'unknown',basis:'unknown',annualFxGBP:'',evidence:'',source:'',sourceDate:'',financialReportingDate:'',reason:'No annual FX assessment recorded.',attested:false,researchHold:false,priority:0,override:'none',overrideReason:'',at:''};
}
export const commercialLabel=(id:CommercialClass)=>COMMERCIAL_CLASSES.find(c=>c.id===id)?.label||'Insufficient evidence';
export function commercialStamp(s:State,l:Lead){return JSON.stringify([l.id,l.stage,l.status,l.lastMeaningfulAt,l.fx,s.meta.workQueues,data(s).records[l.id]||null]);}
export function saveCommercialSuitability(s:State,id:string,input:CommercialInput,expected:string,now:Date){
 const l=s.leads.find(l=>l.id===id);if(!l)throw Error('Prospect missing.');
 if(s.meta.commercialSuitability!==undefined&&data(s)!==s.meta.commercialSuitability)throw Error('The saved commercial assessment format is not supported. Keep a backup.');
 if(commercialStamp(s,l)!==expected)throw Error('Commercial evidence changed. Close and reopen this review.');
 if(!COMMERCIAL_CLASSES.some(c=>c.id===input.classification)||!['actual_fx','cross_border_operations','financial_indicator','unknown'].includes(input.basis)||!['none','allow','exclude'].includes(input.override))throw Error('Choose an available classification, evidence basis and override.');
 const record:CommercialRecord={...input,annualFxGBP:input.annualFxGBP.trim(),evidence:input.evidence.trim(),source:input.source.trim(),reason:input.reason.trim(),overrideReason:input.overrideReason.trim(),at:now.toISOString()};
 if([record.evidence,record.source,record.reason,record.overrideReason].some(x=>x.length>4000))throw Error('Keep each evidence field within 4,000 characters.');
 for(const date of [record.sourceDate,record.financialReportingDate])if(date&&(!validDate(date)||date>localDate(now)))throw Error('Use the actual non-future source/reporting date, or leave unknown dates blank.');
 const assessed=record.classification!=='unknown';
 if(assessed&&(!record.attested||!record.evidence||!record.source||!record.sourceDate||!record.reason))throw Error('Record reviewed FX evidence, its source/date and a reason before classifying commercial scale.');
 const amount=record.annualFxGBP===''?null:Number(record.annualFxGBP);
 if(amount!==null&&(!Number.isFinite(amount)||amount<0))throw Error('Annual FX GBP must be a non-negative amount, or unknown.');
 if(record.classification==='confirmed'&&(record.basis!=='actual_fx'||amount===null||amount<1000000))throw Error('Confirmed £1m+ requires sourced actual annual FX of at least £1m, not turnover, assets or international revenue.');
 if(record.classification==='below'&&(record.basis!=='actual_fx'||amount===null||amount>=1000000))throw Error('Below £1m requires evidence of actual annual FX below £1m. Small employee counts and missing evidence are insufficient.');
 if(record.classification==='likely'&&(record.basis!=='cross_border_operations'||amount!==null&&amount<1000000))throw Error('Likely £1m+ requires credible cross-border billing/payment evidence and a reasoned scale assessment. Financial indicators alone are insufficient.');
 if(record.researchHold&&!record.reason)throw Error('Record the reason for the research hold.');
 if(record.override!=='none'&&!record.overrideReason)throw Error('Record a reason for the manual prospecting override.');
 if(!Number.isInteger(record.priority)||record.priority<0||record.priority>100)throw Error('Qualification priority must be between 0 and 100.');
 const previous=data(s);
 s.meta={...s.meta,commercialSuitability:{...previous,records:{...previous.records,[id]:record},events:[...previous.events,{id:core.uid(),leadId:id,at:record.at,before:previous.records[id]||null,after:record}]}};
}
export function commercialEvents(s:State,id:string){return data(s).events.filter(e=>e.leadId===id).slice().reverse();}
