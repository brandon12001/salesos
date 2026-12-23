import {useMemo,useState} from 'react';
import type {BookRow} from '../lib/coreBook';
import {compareNames} from '../lib/bookCompare';

export function BookCompare({rows,onOpen}:{rows:BookRow[];onOpen:(id:string)=>void}){
 const [list,setList]=useState(''),[filter,setFilter]=useState('All'),[limit,setLimit]=useState(30);
 const result=useMemo(()=>compareNames(rows,list),[rows,list]);
 const filtered=result.results.filter(r=>filter==='All'||r.kind===filter);
 function update(text:string){setList(text);setFilter('All');setLimit(30)}
 return <section className="cb-panel">
  <div className="cb-row"><h2>Check for missing opportunities</h2>
   <button disabled={!list} className="btn secondary small" onClick={()=>update('')}>Clear list</button></div>
  <p>Paste company names from a follow-up list, one per line. This temporary comparison stays in this view. Leaving clears it. No records are added or merged.</p>
  <label className="field">Company names<textarea aria-label="Company names" rows={4} autoComplete="off" spellCheck={false}
   value={list} onChange={e=>update(e.target.value)} placeholder="One company name per line"/></label>
  <p>We check the whole book for matching names, variations of company suffixes and a shared distinctive word. Trading names and subsidiaries can be missed. Verify the legal entity, ownership and latest interaction before acting.</p>
  {result.error&&<p className="cb-warning" role="alert">{result.error}</p>}
  {!!result.results.length&&<>
   <div className="cb-row"><strong role="status">{result.results.length} distinct names · {result.repeats} repeated</strong>
    <select aria-label="Comparison result" value={filter} onChange={e=>{setFilter(e.target.value);setLimit(30)}}>
     {['All','No candidate','Multiple candidates','Check name','Same name'].map(v=><option key={v} value={v}>{v} ({result.results.filter(r=>v==='All'||r.kind===v).length})</option>)}
    </select></div>
   <div className="cb-comparisons">{filtered.slice(0,limit).map(item=><div key={item.name}>
    <div className="cb-row"><strong>{item.name}</strong><small>{item.kind}</small></div>
    {!item.rows.length?<p>Check aliases and existing ownership before considering an addition.</p>:
     item.rows.map(r=><p key={r.lead.id}><button className="text-toggle" onClick={()=>onOpen(r.lead.id)}>{r.lead.company}</button> · {r.lead.stage} · {r.blocked||r.why}</p>)}
   </div>)}</div>
   {limit<filtered.length&&<button className="btn secondary" onClick={()=>setLimit(v=>v+30)}>Show more</button>}
  </>}
 </section>;
}
