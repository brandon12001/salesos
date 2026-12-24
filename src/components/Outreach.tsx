import {createContext,useContext,useState} from 'react';
import type {Contact,Lead,State} from '../types';
import {contactOptions,type Policy} from '../lib/outreach';
import {ownerStamp,reviewLog,type Check,type Decision} from '../lib/outreachReview';
import {protectedTask} from '../lib/intelligence/evidence';
import {suppressed} from '../lib/intelligence/eligibility';
import './Outreach.css';

type Controls={policy:Policy;decide:(c:Check,a:Decision['action'],note:string)=>void;
 owner:(l:Lead,c:Contact,expected:string,confirmed:boolean,note:string)=>void;inspect:(id:string)=>void};
export const Outreach=createContext<Controls|null>(null);
export function useOutreach(){
 const value=useContext(Outreach);
 if(!value)throw Error('Outreach controls are unavailable.');
 return value;
}
function EvidenceForm({label,save,secondary}:{label:string;save:(s:string)=>void;secondary?:(s:string)=>void}){
 const [note,setNote]=useState(''),[error,setError]=useState(''),[visible,show]=useState(false);
 function submit(fn:(s:string)=>void){
  try{fn(note);show(false);setNote('');setError('')}catch(e){setError((e as Error).message)}
 }
 if(!visible)return <button type="button" className="text-toggle" onClick={()=>show(true)}>{label}</button>;
 return <div className="os-evidence">
  <label>Evidence and source<textarea value={note} maxLength={500} onChange={e=>setNote(e.target.value)} placeholder="What did you confirm, when and with whom?"/></label>
  <div className="button-row">
   <button type="button" className="btn secondary small" disabled={note.trim().length<12} onClick={()=>submit(save)}>{secondary?'Verified · clear this flag for 30 days':label}</button>
   {secondary&&<button type="button" className="btn secondary small" disabled={note.trim().length<12} onClick={()=>submit(secondary)}>Keep paused</button>}
   <button type="button" className="text-toggle" onClick={()=>{show(false);setError('');setNote('')}}>Cancel</button>
  </div>{error&&<span role="alert">{error}</span>}
 </div>;
}
export function ContactPanel({state,lead}:{state:State;lead:Lead}){
 const {policy:p,decide,owner}=useOutreach();
 if(suppressed(state,lead)||['Disqualified','Closed Lost'].includes(lead.status))return null;
 const people=contactOptions(state,lead,p),flags=p.checks.get(lead.id)||[];
 const blocked=p.blocked.get(lead.id)||[];
 const confirmed=people.filter(x=>x.owner&&!x.held);
 const suggested=people.find(x=>!x.held&&x.routes.length&&(x.owner||x.title));
 const owners=reviewLog(state).owners;
 const title=confirmed.length?'FX decision-maker on file':suggested?'FX authority to confirm':'Find the FX owner';
 return <section className="os-contact" aria-label="Contact intelligence">
  <div className="os-heading"><b>{title}</b>{!!blocked.length&&<small>{blocked.length} paused</small>}</div>
  {p.unavailable&&<p>{p.unavailable}</p>}
  {p.mismatch.has(lead.id)&&<p>Recheck identity. The company no longer matches its research.</p>}
  {!!blocked.length&&<p>{blocked.some(x=>protectedTask(x.task))?'Keep the original commitment. Check the issue before acting. ':''}{blocked[0].reason}</p>}
  {flags.map(f=>{
   const saved=p.decisions.get(f.stamp);
   return <div className="os-flag" key={f.stamp}>
    <b>{p.open(f)?'Paused':'Verified'} · {f.contactId?lead.contacts.find(c=>c.id===f.contactId)?.name:'Company'}</b>
    <div>{f.finding.fact} <a href={f.finding.url} target="_blank" rel="noreferrer noopener">Source · {f.finding.date}</a></div>
    {saved&&<small>Reviewed {saved.date} · {saved.note}</small>}
    {f.hard?<small>Do not contact. The source needs correction before this block can be lifted.</small>:
     !p.unavailable&&<EvidenceForm label="Review this flag" save={note=>decide(f,'verified',note)} secondary={note=>decide(f,'pause',note)}/>}
   </div>;
  })}
  {confirmed.length>0?<p>{confirmed.map(x=>x.contact.name).join(', ')}</p>:suggested?<p><b>{suggested.contact.name}</b> · {suggested.contact.title}. Check who approves FX and who books the trades.</p>:<p>No unrestricted senior contact identified with a recorded channel.</p>}
  {!!people.length&&<details><summary>Review people and confirm FX responsibility · {people.length}</summary>
   <small>Channels on file can be unverified. A job title alone cannot confirm authority. Promises stay with the original contact.</small>
   {people.map(({contact:c,held,last,owner:confirmed,routes})=>{
    const entry=owners.find(e=>e.contactId===c.id&&e.leadId===lead.id);
    const stamp=ownerStamp(lead,c);
    return <div className="os-person" key={stamp}>
     <strong>{c.name}</strong> · {c.title||'Unknown title'}
     <div>{confirmed?'Recorded decision-maker':'Authority unknown'} · {held?'Paused':routes.join(' · ')||'No usable channel'}</div>
     {last&&<small>Last conversation · {last.slice(0,10)}</small>}
     {entry&&<small>{entry.date} · {entry.note}</small>}
     {(!held||confirmed)&&<EvidenceForm label={confirmed?'Return responsibility to unknown':'I confirmed FX responsibility'} save={note=>owner(lead,c,stamp,!confirmed,note)}/>}
    </div>;
   })}
  </details>}
 </section>;
}
export function PausedWork({state}:{state:State}){
 const {policy:p,inspect}=useOutreach();
 const [limit,more]=useState(6);
 if(p.unavailable)return <div className="os-flag" role="status">{p.unavailable}</div>;
 const cases=state.leads.flatMap(lead=>(p.blocked.get(lead.id)||[]).map(({task,reason})=>({lead,task,reason})))
  .sort((a,b)=>Number(protectedTask(b.task))-Number(protectedTask(a.task))||a.task.dueAt.localeCompare(b.task.dueAt));
 if(!cases.length)return null;
 return <details className="os-pauses"><summary>{cases.length} outreach tasks paused · {cases.filter(x=>protectedTask(x.task)).length} commitments to check</summary>
  {cases.slice(0,limit).map(({lead,task,reason})=><button key={task.id} type="button" onClick={()=>inspect(lead.id)}>
   <b>{lead.company} · {task.type.replaceAll('_',' ')} · {task.dueAt}</b><span>{reason}</span></button>)}
  {cases.length>limit&&<button type="button" onClick={()=>more(limit+12)}>Show more</button>}
 </details>;
}
