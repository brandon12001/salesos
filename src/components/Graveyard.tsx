import {pastedLeads} from '../lib/pastedLeads';
import {useMemo,useState} from 'react';
import type {Activity,Lead,State} from '../types';
import {getBook,parseBook,previewBook,protectedReason,type BookRow} from '../lib/salesforceBook';
import {Badge,Empty,Icon} from './UI';
import '../graveyard.css';

type Props={
 state:State;
 onRestore:(leadId:string)=>void;
 onArchive:(leadId:string)=>void;
 onApply:(rows:BookRow[],expected:number)=>void;
 onOpen:(leadId:string)=>void;
};
type View='owned'|'review'|'archived'|'returned';
const header='Lead ID\tCompany\tName\tLead Status\tEmail\tPhone\tMobile\tTitle\tRegistration\tLast Activity';
const byCompany=(a:{company:string},b:{company:string})=>a.company.localeCompare(b.company,'en-GB');
const date=(value:string)=>{
 if(!value||!/^\d{4}-\d\d-\d\d/.test(value)||!Number.isFinite(Date.parse(value)))return value;
 return new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/London'});
};
function Snapshot({state,onApply,onCancel}:Pick<Props,'state'|'onApply'>&{onCancel:()=>void}){
 const [raw,setRaw]=useState(''),[count,setCount]=useState(''),[error,setError]=useState('');
 const [proof,setProof]=useState<{state:State;rows:BookRow[];plan:ReturnType<typeof previewBook>}|null>(null);
 const expected=Number(count);
 function reset(){setProof(null);setError('')}
 function preview(){
  reset();
  try{
   if(!Number.isSafeInteger(expected)||expected<1)throw Error('Enter the full item count shown in My Leads.');
   const rows=parseBook(raw);
   const plan=previewBook(state,rows,expected);
   setProof({state,rows,plan});
  }catch(e){setError((e as Error).message)}
 }
 function apply(){
  if(!proof||proof.state!==state)return;
  try{onApply(proof.rows,expected)}catch(e){setProof(null);setError((e as Error).message)}
 }
 const plan=proof?.state===state?proof.plan:null;
 return <section aria-label="Update My Leads" className="panel stack gy-paste">
  <div className="gy-line"><h2>Paste the complete My Leads list</h2><button className="btn quiet small" onClick={onCancel}>Cancel</button></div>
  <p>In Salesforce, clear extra filters and load every row in My Leads. Copy the table with column headers and lead links, or paste tab-separated rows with this header. Include each Salesforce lead ID once. Leave unknown values blank.</p>
  <pre tabIndex={0}>{header}</pre>
  <label className="field">Total items shown in Salesforce
   <input inputMode="numeric" type="number" min="1" step="1" placeholder="Full item count" value={count} onChange={e=>{reset();setCount(e.target.value)}}/>
  </label>
  <label className="field">My Leads rows including headers
   <textarea onPaste={e=>{
    try{
     const table=pastedLeads(e.clipboardData.getData('text/html'));
     if(table){e.preventDefault();reset();setRaw(table)}
    }catch(err){e.preventDefault();reset();setRaw('');setError((err as Error).message)}
   }} rows={5} autoComplete="off" spellCheck={false} value={raw} onChange={e=>{reset();setRaw(e.target.value)}} placeholder="Paste here"/>
  </label>
  {error&&<p className="gy-error" role="alert">{error}</p>}
  {proof&&!plan&&<p className="gy-error" role="alert">Your workspace changed. Preview this list again before applying it.</p>}
  {plan?<div className="gy-preview stack">
   <h2>Preview for {expected.toLocaleString('en-GB')} Salesforce leads</h2>
   <dl>{[
    ['Matched',plan.matched],['Unlinked',plan.unlinked],['No longer in snapshot',plan.removed],
    ['Companies to archive',plan.toArchive],['To review',plan.toReview],['Protected',plan.protected]
   ].map(([label,n])=><div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
   <p>Applying this list replaces the previous ownership snapshot in SalesOS. Check the count before continuing. Archived companies leave working queues and keep their history. Salesforce stays unchanged.</p>
   <div className="button-row"><button className="btn primary" onClick={apply}>Apply to SalesOS</button><button className="btn quiet" onClick={reset}>Back to editing</button></div>
  </div>:<div><button className="btn primary" disabled={!raw.trim()||!count} onClick={preview}>Preview changes</button></div>}
 </section>;
}

function PreservedHistory({lead,history}:{lead:Lead;history:Activity[]}){
 const recent=history.slice().sort((a,b)=>b.at.localeCompare(a.at)).slice(0,5);
 return <details className="gy-history">
  <summary>Notes and history · {history.length} {history.length===1?'activity':'activities'}</summary>
  <div>
   <p>{lead.notes||'No company notes recorded.'}</p>
   {lead.contacts.map(c=><p key={c.id}><strong>{c.name||'Unnamed contact'}</strong>{c.title&&' · '+c.title}{c.optedOut&&' · Opted out'}{c.notes&&<small>{c.notes}</small>}</p>)}
   {recent.length>0&&<strong>Recent activity</strong>}
   {recent.map(a=><p key={a.id}>{[date(a.at),a.type,a.outcome].filter(Boolean).join(' · ')}{a.notes&&<small>{a.notes}</small>}{a.followUpNotes&&<small>{a.followUpNotes}</small>}</p>)}
  </div>
 </details>;
}

export function Graveyard({state,onRestore,onArchive,onApply,onOpen}:Props){
 const book=useMemo(()=>getBook(state),[state]);
 const [view,setView]=useState<View>('owned'),[editing,setEditing]=useState(false);
 const [query,setQuery]=useState(''),[stage,setStage]=useState(''),[link,setLink]=useState(''),[limit,setLimit]=useState(40);
 const [error,setError]=useState('');
 const companies=useMemo(()=>new Map(state.leads.map(l=>[l.id,l])),[state.leads]);
 const histories=useMemo(()=>{
  const map=new Map<string,Activity[]>();
  for(const a of state.activities)if(a.leadId){
   if(!map.has(a.leadId))map.set(a.leadId,[]);
   map.get(a.leadId)!.push(a);
  }
  return map;
 },[state.activities]);
 const archived=state.leads.filter(l=>book.archived[l.id]);
 const review=state.leads.filter(l=>book.review[l.id]&&!book.archived[l.id]);
 const isList=view==='owned'||view==='returned';
 const inYard=view==='archived'||view==='returned';
 const rows=view==='returned'?book.returned:book.owned;
 const stages=[...new Set(rows.map(r=>r.stage).filter(Boolean))].sort();
 const needle=query.toLowerCase().trim();
 const matches=(...parts:(string|undefined)[])=>!needle||parts.join(' ').toLowerCase().includes(needle);
 const filteredRows=isList?rows.filter(r=>
  (!stage||r.stage===stage)&&(!link||(link==='matched')===!!r.leadId)&&
  matches(r.company,r.name,r.title,r.id,r.registration,r.phone,r.mobile,r.email,r.stage)
 ).sort(byCompany):[];
 const filteredLeads=isList?[]:(view==='archived'?archived:review).filter(l=>matches(l.company,l.companyNumber,l.companyDomain,l.notes,
  book.archived[l.id]?.reason,book.review[l.id],...l.contacts.flatMap(c=>[c.name,c.title,...c.methods.map(m=>m.value)]))).sort(byCompany);
 const count=filteredRows.length+filteredLeads.length;
 function clear(){setLimit(40);setQuery('');setStage('');setLink('');setError('')}
 function select(next:View){clear();setView(next)}
 function move(lead:Lead,restore:boolean){
  const action=restore?'Restore '+lead.company+' in SalesOS? Existing holds and opt-outs still apply.':'Move '+lead.company+' to the Graveyard? Its tasks will leave working queues. All notes and history are kept.';
  if(!window.confirm(action+' Salesforce ownership will stay unchanged.'))return;
  setError('');
  try{if(restore)onRestore(lead.id);else onArchive(lead.id)}catch(e){setError((e as Error).message)}
 }
 return <div className="page-content gy">
  <header className="page-heading">
   <div><span className="eyebrow">SALESFORCE · SALESOS</span><h1>Lead ownership</h1>
    <p>{book.asOf?'My Leads as of '+date(book.asOf):'No My Leads list on file'} · Updated by paste only</p>
   </div>
   {!editing&&<button className="btn secondary" onClick={()=>setEditing(true)}><Icon name="copy" size={16}/> Paste My Leads</button>}
  </header>
  {editing&&<Snapshot state={state} onCancel={()=>setEditing(false)} onApply={(newRows,expected)=>{onApply(newRows,expected);setEditing(false);select('owned')}}/>}
  <nav className="gy-tabs" aria-label="Lead ownership views">
   <button aria-pressed={view==='owned'} onClick={()=>select('owned')}>Owned <b>{book.owned.length}</b></button>
   <button aria-pressed={view==='review'} onClick={()=>select('review')}>Review <b>{review.length}</b></button>
   <button aria-pressed={inYard} onClick={()=>select('archived')}>Graveyard <b>{archived.length}</b></button>
  </nav>
  <section className="panel stack">
   {inYard&&<div className="button-row">
    <button className={'btn small '+(view==='archived'?'primary':'quiet')} aria-pressed={view==='archived'} onClick={()=>select('archived')}>Archived companies · {archived.length}</button>
    <button className={'btn small '+(view==='returned'?'primary':'quiet')} aria-pressed={view==='returned'} onClick={()=>select('returned')}>Returned leads · {book.returned.length}</button>
   </div>}
   <p>{{
    owned:'Each Salesforce lead has its own row. Multiple contacts can link to the same SalesOS company.',
    review:'Check these companies against Salesforce before archiving. Open a company to review its contacts and commitments.',
    archived:'Archived companies stay out of working queues. Restoring a company only changes SalesOS. Check Salesforce ownership before outreach.',
    returned:'Previously returned leads and records missing from a later ownership list appear here. This list is read-only. Other contacts at the same company may still be yours.'
   }[view]}</p>
   <div className="filters">
    <div className="search-wrap"><Icon name="search"/><input aria-label="Search lead ownership" type="search" placeholder={isList?'Company, contact, email or lead ID':'Company, contact or notes'} value={query} onChange={e=>{setLimit(40);setQuery(e.target.value)}}/></div>
    {isList&&<select aria-label="Salesforce status" value={stage} onChange={e=>{setLimit(40);setStage(e.target.value)}}><option value="">All Salesforce statuses</option>{stages.map(s=><option key={s}>{s}</option>)}</select>}
    {view==='owned'&&<select aria-label="SalesOS match" value={link} onChange={e=>{setLimit(40);setLink(e.target.value)}}><option value="">All matches</option><option value="matched">Linked to SalesOS</option><option value="unlinked">Unlinked</option></select>}
   </div>
   <div className="gy-line"><small role="status">{Math.min(count,limit)} of {count} {isList?'Salesforce leads':'SalesOS companies'}</small>
    {(query||stage||link)&&<button className="btn small quiet" onClick={clear}>Clear filters</button>}
   </div>
   {error&&<div role="alert" className="gy-error">{error}</div>}
   {!count&&<Empty title={query||stage||link?'No matches':view==='owned'?'No owned leads recorded':view==='review'?'No companies to review':view==='archived'?'No archived companies':'No returned leads'}
    detail={query||stage||link?'Clear the filters or try a shorter search.':view==='owned'?'Paste your complete My Leads list to compare it with SalesOS.':undefined}/>}
   <div className="gy-list">
    {filteredRows.slice(0,limit).map(row=>{
     const lead=row.leadId?companies.get(row.leadId):undefined;
     const contact=lead?.contacts.find(c=>c.id===row.contactId);
     return <article className="gy-record" key={row.id}>
      <div><strong>{row.company}</strong><small>{row.name||'Company only'}{row.title&&' · '+row.title}</small><small>{row.id}</small></div>
      <div><Badge tone={view==='returned'?'muted':'blue'}>{row.stage||'Status unknown'}</Badge>{row.activity&&<small>Last activity {date(row.activity)}</small>}</div>
      <div>{row.email&&<span>{row.email}</span>}<small>{[row.mobile,row.phone].filter(Boolean).join(' · ')}</small>{!row.email&&!row.mobile&&!row.phone&&<small>No contact details</small>}</div>
      {view==='owned'&&<div className="gy-end">{lead&&!book.archived[lead.id]?<>
       <button className="btn small secondary" onClick={()=>onOpen(lead.id)}>Open company <Icon name="arrow" size={14}/></button>
       <small>{contact?'Contact matched':'Company matched'}</small>
      </>:<Badge tone="amber">{lead?'Archived':'Unlinked'}</Badge>}</div>}
     </article>;
    })}
    {filteredLeads.slice(0,limit).map(lead=>{
     const archive=book.archived[lead.id];
     const blocked=archive?'':protectedReason(state,lead);
     return <article className="gy-company" key={lead.id}>
      <div className="gy-line">
       <div><strong>{lead.company}</strong><small>{[lead.status,lead.stage,archive?.at&&'Archived '+date(archive.at)].filter(Boolean).join(' · ')}</small></div>
       <div className="button-row">{!archive&&<button className="btn small secondary" onClick={()=>onOpen(lead.id)}>Open company</button>}
        <button className="btn small quiet" disabled={!!blocked} onClick={()=>move(lead,!!archive)}>{archive?'Restore in SalesOS':'Move to Graveyard'}</button>
       </div>
      </div>
      <p>{blocked&&<Badge tone="amber">Protected</Badge>} {blocked||archive?.reason||book.review[lead.id]}</p>
      <PreservedHistory lead={lead} history={histories.get(lead.id)||[]}/>
     </article>;
    })}
   </div>
   {count>limit&&<button className="btn secondary" onClick={()=>setLimit(n=>n+40)}>Show {Math.min(40,count-limit)} more</button>}
  </section>
 </div>;
}
