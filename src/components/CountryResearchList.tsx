import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import type {State} from '../types';
import {countryResearchPrompt,missingCountryList} from '../lib/countryResearchList';
import {Icon} from './UI';

const batchSize = 20;
const companyCount = (n:number) => n+' '+(n===1?'company':'companies');

export function CountryResearchList({state,inline=false}:{state:State;inline?:boolean}) {
 const [open,setOpen] = useState(false);
 return <>
  <button type="button" className={inline?'text-toggle':'btn secondary small'} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
   {inline?'Open research list':'Missing countries'}
  </button>
  {open && createPortal(<ResearchDialog state={state} dismiss={()=>setOpen(false)}/>,document.body)}
 </>;
}

function ResearchDialog({state,dismiss}:{state:State;dismiss:()=>void}) {
 const dialog = useRef<HTMLDialogElement>(null);
 const title = useId();
 const [batch,setBatch] = useState('all');
 const [feedback,setFeedback] = useState<{prompt:string;manual:boolean}|null>(null);
 const {companies,optedOut} = useMemo(()=>missingCountryList(state),[state]);
 const starts = Array.from({length:Math.ceil(companies.length/batchSize)},(_,index)=>index*batchSize);
 const selected = companies.length>batchSize && starts.includes(Number(batch)) && batch!=='all' ? batch : 'all';
 const shown = selected==='all' ? companies : companies.slice(Number(selected),Number(selected)+batchSize);
 const prompt = countryResearchPrompt(shown);
 const manual = feedback?.prompt===prompt && feedback.manual;
 const fallback = useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{if (dialog.current && !dialog.current.open) dialog.current.showModal()},[]);
 useEffect(()=>{if (manual) {fallback.current?.focus(); fallback.current?.select()}},[manual,prompt]);
 async function copy() {
  try {
   await navigator.clipboard.writeText(prompt);
   setFeedback({prompt,manual:false});
  } catch {
   setFeedback({prompt,manual:true});
  }
 }
 return <dialog ref={dialog} role="dialog" aria-labelledby={title} className="country-research-dialog" onClose={dismiss}>
  <div className="dialog-top">
   <h2 id={title}>Missing countries</h2>
   <button type="button" className="icon-btn" aria-label="Close research list" onClick={()=>dialog.current?.close()}><Icon name="x"/></button>
  </div>
  <div className="dialog-content stack">
   {companies.length>0 ? <>
    <p>{companyCount(companies.length)} to research across your active and reserve records. Paste the copied list into ChatGPT to get a country enrichment CSV.</p>
    <div className="button-row">
     {companies.length>batchSize && <select aria-label="Companies to copy" value={selected} onChange={e=>{setBatch(e.target.value);setFeedback(null)}}>
      <option value="all">All {companies.length} companies</option>
      {starts.map(start=><option key={start} value={start}>Companies {start+1}–{Math.min(start+batchSize,companies.length)}</option>)}
     </select>}
     <button type="button" className="btn primary" onClick={()=>void copy()}><Icon name="copy"/>Copy for ChatGPT</button>
    </div>
    {feedback?.prompt===prompt && <p role="status">{manual?'Clipboard unavailable. Select and copy the research prompt below.':'Copied '+companyCount(shown.length)+' and the research instructions.'}</p>}
    {manual && <textarea ref={fallback} aria-label="Research prompt to copy" readOnly rows={6} value={prompt}/>}
    <p className="hint">Upload the reviewed CSV in <strong>Settings &amp; data → Update company descriptions &amp; industries</strong>. Companies leave this list as soon as their country field is filled.</p>
    <div className="table-wrap"><table className="data-table" aria-label="Companies missing countries">
     <thead><tr><th scope="col">Company</th><th scope="col">Company number</th><th scope="col">Website</th></tr></thead>
     <tbody>{shown.map(row=><tr key={row.id}><td>{row.company}</td><td>{row.number||'—'}</td><td>{row.domain||'—'}</td></tr>)}</tbody>
    </table></div>
   </> : <p>{optedOut.length?'No companies available to copy.':'No companies need country research.'}</p>}
   {optedOut.length>0 && <details><summary>Opted out · excluded from copying ({optedOut.length})</summary>
    <ul>{optedOut.map((name,index)=><li key={index}>{name}</li>)}</ul>
   </details>}
  </div>
 </dialog>;
}
