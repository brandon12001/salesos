import {useMemo} from 'react';
import type {State} from '../types';
import {industryForLead,industryOptions,type IndustryFocusConfig,type IndustryOption} from '../lib/industryFocus';

type Props={state:State;focus:IndustryFocusConfig;due:Map<string,number>;reserve?:{byIndustry:Map<string,number>;total:number};onChange:(enabled:boolean,category:string)=>void};

export function IndustryPicker({state,focus,due,reserve,onChange}:Props){
 const options=useMemo(()=>industryOptions(state),[state]);
 const represented=useMemo(()=>new Set(state.leads.map(lead=>industryForLead(state,lead))),[state]);
 const ready:IndustryOption[]=[],waiting:IndustryOption[]=[],empty:IndustryOption[]=[];
 for(const option of options){
  if(due.has(option.id)||reserve?.byIndustry.has(option.id))ready.push(option);
  else if(represented.has(option.id))waiting.push(option);
  else empty.push(option);
 }
 ready.sort((a,b)=>(due.get(b.id)||0)-(due.get(a.id)||0)||(reserve?.byIndustry.get(b.id)||0)-(reserve?.byIndustry.get(a.id)||0)||a.label.localeCompare(b.label));
 const choices=(items:IndustryOption[],label:string,showCounts:boolean)=>items.length>0&&
  <optgroup label={label}>{items.map(option=>{
   const n=due.get(option.id)||0,banked=reserve?.byIndustry.get(option.id)||0;
   return <option key={option.id} value={option.id}>{option.label}{showCounts?` · ${n} ${n===1?'call':'calls'} due`:''}{banked>0&&` · ${banked} ready in Reserve`}</option>;
  })}</optgroup>;
 return <>
  <label className="mini-toggle" title="Keep routine prospecting in one industry. Due promises still take priority.">
   <input type="checkbox" role="switch" aria-label="Industry Focus" checked={focus.enabled} onChange={e=>onChange(e.target.checked,focus.category)}/> Industry Focus
  </label>
  <select className="industry-focus-select" aria-label="Focus industry" value={focus.enabled?focus.category:'all'}
   onChange={e=>onChange(e.target.value!=='all',e.target.value==='all'?focus.category:e.target.value)}>
   <option value="all">All industries{reserve&&reserve.total>0&&` · ${reserve.total} ready in Reserve`}</option>
   {choices(ready,reserve?'Calls due or ready in Reserve':'Calls due in this work queue',true)}
   {choices(waiting,'In your workspace · no calls due here',true)}
   {choices(empty,'More industries',false)}
  </select>
 </>;
}
