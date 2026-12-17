import {useMemo,useState} from 'react';
import type {State} from '../types';
import {emailModeData,emailModeQueue,importEmailModePack,openEmailModeDraft,confirmEmailModeSent,resetEmailModeDraft,setEmailModeDate} from '../lib/emailMode';
import {outlookLink} from '../lib/outlookDraft';
type Props={state:State;syncStatus:string;mutate:(fn:(s:State)=>unknown)=>void;onProspect:(id:string)=>void;onSettings:()=>void};
export function EmailMode({state,syncStatus,mutate,onProspect,onSettings}:Props){
 const [filter,setFilter]=useState('ready'),[selected,setSelected]=useState(''),[error,setError]=useState(''),[ack,setAck]=useState(false);
 const rows=useMemo(()=>emailModeQueue(state,new Date()),[state]),data=emailModeData(state);
 const durable=['local','saved'].includes(syncStatus),counts=Object.fromEntries(['ready','missing','held','opened','sent'].map(k=>[k,rows.filter(r=>r.status===k).length]));
 const shown=rows.filter(r=>filter==='all'||r.status===filter),row=shown.find(r=>r.entry.company===selected)||shown[0];
 function act(fn:(s:State)=>unknown){try{mutate(fn);setError('');return true}catch(e){setError((e as Error).message);return false}}
 return <div className="page-content"><div className="page-heading"><div><span className="eyebrow">PROTECTED ACCOUNTS</span><h1>Email Mode</h1><p>Review a short, researched draft, open Outlook, then confirm the actual send.</p></div><button className="btn secondary" onClick={onSettings}>Outlook settings</button></div>
 <div className="panel stack"><label className="field">Import ranked email pack (JSON)<input type="file" accept=".json,application/json" disabled={!durable} onChange={async e=>{const file=e.target.files?.[0];if(file){try{const body=await file.text();if(act(s=>importEmailModePack(s,body))){setFilter('ready');setSelected('')}}catch(e){setError((e as Error).message)}}e.target.value=''}}/></label>
 <label className="field">Follow-up date (when no existing call)<input type="date" value={data.followUpDate} disabled={!durable} onChange={e=>act(s=>setEmailModeDate(s,e.target.value,new Date()))}/></label>
 <p className="hint">Import does not create leads, alter ownership or send email. Existing opportunities and promises stay individual. Sends require your work Outlook account and saved Salesforce BCC.</p>
 <progress max={Math.max(1,rows.length)} value={counts.sent}/><strong>{counts.sent} / {rows.length} confirmed sent</strong>
 <div className="filters">{['ready','opened','missing','held','sent','all'].map(k=><button key={k} className={'btn '+(filter===k?'primary':'secondary')} onClick={()=>{setFilter(k);setSelected('');setAck(false)}}>{k==='missing'?'Needs email':k[0].toUpperCase()+k.slice(1)} ({k==='all'?rows.length:counts[k]})</button>)}</div>
 {!durable&&<p role="status">Wait for saved workspace before opening or confirming a draft.</p>}
 </div>
 {error&&<p role="alert" className="form-error">{error}</p>}
 {row&&<section className="panel stack"><div className="page-heading"><div><span className="eyebrow">RANK {row.entry.rank} · {row.status.toUpperCase()}</span><h2>{row.entry.company}</h2></div>{row.lead&&<button className="btn secondary" onClick={()=>onProspect(row.lead!.id)}>Open prospect</button>}</div>
 <p>{row.entry.fact}</p><small>Evidence: {row.entry.source}</small>
 {row.draft&&<><strong>To: {row.draft.to}</strong><small>Bcc: {row.draft.bcc}</small><strong>Subject: {row.draft.subject}</strong><p style={{whiteSpace:'pre-wrap'}}>{row.draft.body}</p></>}
 {row.reason&&<p className="hint">{row.reason}</p>}
 {row.status==='ready'&&row.draft&&<a className="btn primary" href={durable?outlookLink(row.draft):undefined} aria-disabled={!durable} onClick={e=>{if(!durable||!act(s=>openEmailModeDraft(s,row.entry.company,row.draft!,new Date())))e.preventDefault();else{setFilter('opened');setSelected(row.entry.company);setAck(false)}}}>Open in Outlook</a>}
 {row.status==='opened'&&<><label className="check-row"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/> I checked Outlook and actually sent this email.</label><button className="btn primary" disabled={!ack||!durable} onClick={()=>{if(act(s=>confirmEmailModeSent(s,row.entry.company,new Date()))){setAck(false);setFilter('ready');setSelected('')}}}>Confirm sent &amp; next</button><button className="btn secondary" disabled={!durable} onClick={()=>{if(window.confirm('Confirm this draft was NOT sent and close the Outlook draft before reopening.'))if(act(s=>resetEmailModeDraft(s,row.entry.company))){setFilter('ready');setAck(false)}}}>Not sent — reset draft</button></>}
 </section>}
 <div className="panel stack"><h2>{filter==='missing'?'Missing-email enrichment queue':'Ranked queue'}</h2>{!shown.length?<p>No accounts in this view.</p>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Rank</th><th>Company</th><th>Status</th><th>Review</th></tr></thead><tbody>{shown.map(r=><tr key={r.entry.company}><td>{r.entry.rank}</td><td><strong>{r.entry.company}</strong></td><td>{r.status}<small>{r.reason}</small></td><td><button className="btn quiet small" onClick={()=>{setSelected(r.entry.company);setAck(false);window.scrollTo({top:0,behavior:'smooth'})}}>Review</button></td></tr>)}</tbody></table></div>}</div>
 </div>
}
