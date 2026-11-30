import {useState} from 'react';
import type {Lead,State} from '../types';
import {COMMERCIAL_CLASSES,commercialEvents,commercialLabel,commercialStamp,commercialSuitability,type CommercialInput} from '../lib/commercialSuitability';
import {Field} from './Dialogs';

export function CommercialSuitabilityForm({state,lead,onSave}:{state:State;lead:Lead;onSave:(input:CommercialInput,expected:string)=>string|void}){
 const [input,setInput]=useState<CommercialInput>(()=>commercialSuitability(state,lead)),[expected]=useState(()=>commercialStamp(state,lead)),[error,setError]=useState('');
 const update=<K extends keyof CommercialInput>(key:K,value:CommercialInput[K])=>setInput(previous=>({...previous,[key]:value,...(['classification','basis','annualFxGBP','evidence','source','sourceDate'].includes(key)?{attested:false}:{})}));
 const events=commercialEvents(state,lead.id);
 return <section className="stack" aria-label="Commercial suitability assessment"><p>Assess annual currency exchange separately from turnover, assets, international revenue, pipeline, readiness and working queue. Unknown evidence stays unknown and does not block discovery calls. Small Business placements, reviewed Below £1m FX assessments and explicit research holds stay outside normal cold calling.</p>
 <label className="field">Annual FX classification<select aria-label="Annual FX classification" value={input.classification} onChange={e=>update('classification',e.target.value as CommercialInput['classification'])}>{COMMERCIAL_CLASSES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
 <label className="field">Evidence basis<select aria-label="Commercial evidence basis" value={input.basis} onChange={e=>update('basis',e.target.value as CommercialInput['basis'])}><option value="unknown">Unknown / not established</option><option value="actual_fx">Actual FX transactions / buyer-confirmed FX</option><option value="cross_border_operations">Cross-border billing, payroll or contractor payments</option><option value="financial_indicator">Financial supporting indicator only</option></select></label>
 <Field label="Annual FX amount in GBP (unknown may stay blank)" type="number" value={input.annualFxGBP} onChange={v=>update('annualFxGBP',v)}/>
 <Field label="Supporting FX evidence" multiline value={input.evidence} onChange={v=>update('evidence',v)}/><Field label="Evidence source URL or reference" value={input.source} onChange={v=>update('source',v)}/>
 <div className="two-fields"><Field label="Source evidence date" type="date" value={input.sourceDate} onChange={v=>update('sourceDate',v)}/><Field label="Financial reporting date (if known)" type="date" value={input.financialReportingDate} onChange={v=>update('financialReportingDate',v)}/></div>
 <Field label="Commercial assessment / hold reason" multiline value={input.reason} onChange={v=>update('reason',v)}/>
 <label className="check-row"><input type="checkbox" checked={input.attested} onChange={e=>update('attested',e.target.checked)}/>I reviewed the FX evidence. Turnover, assets, headcount and overseas revenue alone do not establish annual FX volume.</label>
 <label className="check-row"><input type="checkbox" checked={input.researchHold} onChange={e=>update('researchHold',e.target.checked)}/>Hold cold prospecting until commercial research is resolved</label>
 <label className="check-row"><input type="checkbox" checked={input.priority>0} onChange={e=>update('priority',e.target.checked?input.priority||1:0)}/>Prioritise commercial qualification</label>
 <label className="field">Manual cold-prospecting override<select aria-label="Manual cold-prospecting override" value={input.override} onChange={e=>update('override',e.target.value as CommercialInput['override'])}><option value="none">Use assessment rules</option><option value="allow">Allow cold prospecting with a recorded reason</option><option value="exclude">Exclude from cold prospecting</option></select></label>
 {input.override!=='none'&&<Field label="Manual override reason" multiline value={input.overrideReason} onChange={v=>update('overrideReason',v)}/>}
 <p className="hint">Promised callbacks, meetings, genuine opportunities and active conversations remain protected. Overrides never bypass ownership, opt-outs or invalid contact details. These controls do not change any FX discovery or task.</p>
 {events.length>0&&<details><summary>Assessment history ({events.length})</summary>{events.slice(0,20).map(e=><p key={e.id}><strong>{commercialLabel(e.after.classification)}</strong> · {e.at.slice(0,10)}<br/>{e.after.reason}</p>)}</details>}
 {error&&<p className="form-error" role="alert">{error}</p>}<button className="btn secondary" onClick={()=>{const failure=onSave(input,expected);if(failure)setError(failure)}}>Save commercial suitability</button></section>;
}
