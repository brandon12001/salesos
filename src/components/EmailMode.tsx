import {useOutreach} from './Outreach';
import {useMemo,useState} from 'react';
import type {State} from '../types';
import {emailModeData,emailModeQueue,importEmailModePack,openEmailModeDraft,confirmEmailModeSent,resetEmailModeDraft,setEmailModeDate} from '../lib/emailMode';
import {outlookLink} from '../lib/outlookDraft';
type Props={state:State;syncStatus:string;mutate:(fn:(s:State)=>unknown)=>void;onProspect:(id:string)=>void;onSettings:()=>void};
export function EmailMode({state,syncStatus,mutate,onProspect,onSettings}:Props){
 const [later,setLater]=useState<string[]>([]);
 const [filter,setFilter]=useState('ready'),[selected,setSelected]=useState(''),[error,setError]=useState('');
 const {policy}=useOutreach();
 const rows=useMemo(()=>emailModeQueue(state,new Date(),policy.route),[state,policy]),data=emailModeData(state);
 // commit() clones the workspace, persists it locally, then publishes that exact
 // document. Only this confirmation can unlock a handoff before its cloud receipt.
 const [confirmed,setConfirmed]=useState<ReturnType<typeof confirmEmailModeSent>>();
 const durable=syncStatus==='local'||syncStatus==='saved';
 const syncingConfirmation=syncStatus==='saving'&&!!confirmed&&data.rows.includes(confirmed);
 const canOpen=durable||syncingConfirmation;
 const counts=Object.fromEntries(['ready','missing','held','opened','sent'].map(k=>[k,rows.filter(r=>r.status===k).length]));
 const shown=rows.filter(r=>filter==='all'||r.status===filter);
 const row=shown.find(r=>r.entry.company===selected)||(filter==='ready'&&shown.find(r=>!later.includes(r.entry.company)))||shown[0];
 function skip(company:string){
  const skipped=[...later.filter(item=>item!==company),company];
  const next=shown.find(r=>!skipped.includes(r.entry.company));
  setLater(next?skipped:[]);setSelected((next||shown.find(r=>r.entry.company!==company))?.entry.company||'');
 }
 function act(fn:(s:State)=>unknown){try{mutate(fn);setError('');return true}catch(e){setError((e as Error).message);return false}}
 function confirmSent(company:string){
  let entry:ReturnType<typeof confirmEmailModeSent>|undefined;
  if(!durable||!act(s=>{entry=confirmEmailModeSent(s,company,new Date())}))return;
  setConfirmed(entry);
  setFilter('ready');
  setSelected('');
 }
 return <div className="page-content"><div className="page-heading"><div><span className="eyebrow">PROTECTED ACCOUNTS</span><h1>Email Mode</h1><p>Review a short, researched draft, open Outlook, then confirm the actual send.</p></div><button className="btn secondary" onClick={onSettings}>Outlook settings</button></div>
 <div className="panel stack"><details open={!rows.length}><summary>{rows.length?'Import pack or adjust follow-up date':'Set up Email Mode'}</summary><label className="field">Import ranked email pack (JSON)<input type="file" accept=".json,application/json" disabled={!durable} onChange={async e=>{const file=e.target.files?.[0];if(file){try{const body=await file.text();if(act(s=>importEmailModePack(s,body))){setFilter('ready');setSelected('')}}catch(e){setError((e as Error).message)}}e.target.value=''}}/></label>
 <label className="field">Follow-up date (when no existing call)<input type="date" value={data.followUpDate} disabled={!durable} onChange={e=>act(s=>setEmailModeDate(s,e.target.value,new Date()))}/></label>
 <p className="hint">Import does not create leads, alter ownership or send email. Existing opportunities and promises stay individual. Sends require your work Outlook account and saved Salesforce BCC.</p></details>
 <strong>{counts.sent} confirmed sent · {counts.ready} ready · {counts.opened} awaiting confirmation</strong>
 <div className="filters">{['ready','opened','missing','held','sent','all'].map(k=><button key={k} className={'btn '+(filter===k?'primary':'secondary')} onClick={()=>{setFilter(k);setSelected('')}}>{k==='missing'?'Needs email':k[0].toUpperCase()+k.slice(1)} ({k==='all'?rows.length:counts[k]})</button>)}</div>
 {!durable&&<p role="status">{syncingConfirmation?'Saved in this browser. Syncing with the cloud…':'Wait for saved workspace before opening or confirming a draft.'}</p>}
 </div>
 {error&&<p role="alert" className="form-error">{error}</p>}
 {row&&<section className="panel stack"><div className="page-heading"><div><span className="eyebrow">RANK {row.entry.rank} · {row.status.toUpperCase()}</span><h2>{row.entry.company}</h2></div>{row.lead&&<button className="btn secondary" onClick={()=>onProspect(row.lead!.id)}>Open prospect</button>}</div>
 <details><summary>Research and source</summary><p>{row.entry.fact}</p><small>{row.entry.source}</small></details>
 {row.draft&&<><strong>To: {row.draft.to}</strong><details><summary>Salesforce BCC included</summary><small style={{overflowWrap:'anywhere'}}>{row.draft.bcc}</small></details><strong>Subject: {row.draft.subject}</strong><p style={{whiteSpace:'pre-wrap'}}>{row.draft.body}</p></>}
 {!row.draft&&!row.entry.hold&&<details><summary>Preview prepared copy</summary><strong>{row.entry.subject}</strong><p style={{whiteSpace:'pre-wrap'}}>{row.entry.body}</p></details>}
 {row.status==='opened'&&row.draft&&policy.route(row.draft.leadId,row.draft.contactId,'email')&&<p className="os-flag">Outreach paused since opening. Close any unsent draft. Reconcile only mail you actually sent.</p>}
 {row.reason&&<p className="hint">{row.reason}</p>}
 {row.status==='ready'&&row.draft&&<a className="btn primary" href={canOpen?outlookLink(row.draft):undefined} aria-disabled={!canOpen} onClick={e=>{if(!canOpen||!act(s=>openEmailModeDraft(s,row.entry.company,row.draft!,new Date(),policy.route)))e.preventDefault();else{setFilter('opened');setSelected(row.entry.company)}}}>Open in Outlook</a>}
 {filter==='ready'&&row.status==='ready'&&shown.length>1&&<button className="btn secondary" onClick={()=>skip(row.entry.company)}>Skip for now</button>}
 {row.status==='opened'&&<><button className="btn primary" disabled={!durable} onClick={()=>confirmSent(row.entry.company)}>Confirm sent &amp; next</button><button className="btn secondary" disabled={!durable} onClick={()=>{if(window.confirm('Confirm this draft was NOT sent and close the Outlook draft before reopening.'))if(act(s=>resetEmailModeDraft(s,row.entry.company))){setFilter('ready')}}}>Not sent — reset draft</button></>}
 </section>}
 <div className="panel stack"><h2>{filter==='missing'?'Missing-email enrichment queue':'Ranked queue'}</h2>{!shown.length?<p>No accounts in this view.</p>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Rank</th><th>Company</th><th>Status</th><th>Review</th></tr></thead><tbody>{shown.map(r=><tr key={r.entry.company}><td>{r.entry.rank}</td><td><strong>{r.entry.company}</strong></td><td>{r.status}<small>{r.reason}</small></td><td><button className="btn quiet small" onClick={()=>{setSelected(r.entry.company);window.scrollTo({top:0,behavior:'smooth'})}}>Review</button></td></tr>)}</tbody></table></div>}</div>
 </div>
}
