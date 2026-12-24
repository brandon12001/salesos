import {useEffect,useMemo,useState} from 'react';
import type {State,Task} from '../types';
import {recoveryHold,recoveryReviews,sections,type Review} from '../lib/salesManager';
import {opportunityScheduleLabel} from '../lib/opportunities';
import {localDate,validDate} from '../lib/intelligence/evidence';
import {localAIStatus} from '../lib/localNoteAI';
import {Badge,Empty,Icon} from './UI';
import {useOutreach} from './Outreach';
import {NoteReview} from './NoteReview';
import './SalesManager.css';

function dateText(at:string){
 if(!validDate(at))return 'Check date';
 return new Date(at+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
}
const slot=(task:Task)=>[dateText(task.dueAt),task.dueTime].filter(Boolean).join(' ');
const attention=[
 {key:'missed',label:'Overdue commitments',matches:(r:Review)=>r.overdueCommitments.length>0},
 {key:'deals',label:'Overdue deal work',matches:(r:Review)=>r.overdueDeals.length>0},
 {key:'missing',label:'No dated next step',matches:(r:Review)=>r.missingNext},
 {key:'inbound',label:'Buyer to reply',matches:(r:Review)=>r.inbound},
];

export function ManagerStrip({rows,currentId,onOpen}:{rows:Review[];currentId?:string;onOpen:(id?:string)=>void}){
 if(!rows.length)return null;
 // When the last callable item is held, keep a route to the buyer evidence.
 const current=rows.find(r=>r.lead.id===currentId)||(!currentId?rows.find(r=>r.section==='caution'&&r.task&&['call','callback'].includes(r.task.type)):undefined);
 const caution=current?.section==='caution';
 const summary=Object.entries(sections).map(([key,label])=>{
  const count=rows.filter(r=>r.section===key).length;
  return count?label+' '+count:'';
 }).filter(Boolean).join(' · ');
 return <button type="button" className={'sm-strip'+(caution?' sm-warn':'')} onClick={()=>onOpen(current?.lead.id)}>
  <Icon name={caution?'alert':'target'} size={16}/>
  <b>Sales Manager · {rows.length}</b>
  <span>{current?(caution?'Before calling · ':'This company · ')+current.title:summary}</span><strong>Review</strong><Icon name="arrow" size={16}/>
 </button>;
}

function ReviewCard({row,open,edit}:{row:Review;open:()=>void;edit:()=>void}){
 const {lead,task,source,section,block,commitments}=row;
 const hold=task?recoveryHold(row,task):'';
 const slotLabel=(t:Task)=>row.inbound&&t.type==='callback'&&(!source?.contactId||t.contactId===source.contactId)
   ?'Saved callback · direction unclear':opportunityScheduleLabel(t);
 const [expanded,setExpanded]=useState(false);
 const contact=lead.contacts.find(c=>c.id===source?.contactId);
 const sourceDate=source&&(validDate(source.at)?source.at:localDate(new Date(source.at)));
 return <article className={'sm-case sm-'+section} aria-label={'Review · '+lead.company}>
  <div className="sm-head">
   <div><Badge tone={section==='caution'?'red':section==='schedule'?'amber':section==='revenue'?'green':'blue'}>{sections[section]}</Badge>
    {task&&!commitments.length&&!row.overdueDeals.length&&!row.missingNext&&<small>{slot(task)}</small>}</div>
   <small>{lead.leadPool==='reserve'?'Reserve · ':''}{lead.stage}</small>
  </div>
  <h2>{lead.company}</h2>
  {row.window&&<small>Contact window · {row.window}</small>}
  {row.missingNext&&<small className="sm-gap">No dated next step beyond routine work</small>}
  <p className="sm-why"><strong>{row.title}</strong> · {row.reason}</p>
  {!expanded&&row.excerpt&&<q className="sm-quote">{row.excerpt}</q>}
  {block&&<p className="sm-block"><Icon name="alert" size={15}/><span>Internal review only · {block}</span></p>}
  {!block&&hold&&hold!==row.title&&<p className="sm-block">Outreach paused · {hold}</p>}
  <p className="sm-action">{row.action}</p>
  {commitments.map(t=><p className="sm-date" key={t.id}><Icon name="clock" size={15}/>
   {row.overdueCommitments.includes(t)?'Overdue · ':''}{slotLabel(t)} · {slot(t)}</p>)}
  {row.overdueDeals.map(t=><p className="sm-date" key={t.id}><Icon name="clock" size={15}/>
   Deal review overdue · {slot(t)}</p>)}
  <div className="button-row">
   <button type="button" className="btn secondary small" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Hide evidence':'Show evidence'}</button>
   <button type="button" className="btn secondary small" onClick={open}>Open prospect</button>
   {row.opportunity&&!block&&section!=='caution'&&<button type="button" className="btn secondary small" onClick={edit}>Review next step</button>}
  </div>
  {expanded&&<div className="sm-evidence">
   {source?<><small>{source.label} · {dateText(sourceDate!)}{contact?' · '+contact.name:''}</small>
    <p>{source.text||'No note recorded for this event.'}</p>
    {source.text&&<NoteReview text={source.text} showHint={false}/>}
   </>:<p>No relevant conversation note found. Check the original record.</p>}
   {task&&<p>Saved task · {task.type.replaceAll('_',' ')} · {slot(task)}</p>}
   {row.overdueDeals.map(t=><p key={t.id}>Internal objective · {t.objective||t.title}</p>)}
   {lead.barrier&&<p>Recorded blocker · {lead.barrier}</p>}
   <small>{row.opportunity?'Recorded opportunity':'Review candidate only'} · {lead.status} · Readiness {lead.readiness??'unknown'}</small>
  </div>}
 </article>;
}

type Props={state:State;reviewId?:string;onOpen:(id:string)=>void;onEdit:(id:string)=>void;onBack:()=>void};
export function SalesManager({state,reviewId,onOpen,onEdit,onBack}:Props){
 const [tick,setTick]=useState(0);
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('all');
 const [draft,setDraft]=useState('');
 const [ai,setAI]=useState<Awaited<ReturnType<typeof localAIStatus>>>();
 useEffect(()=>{
  let active=true;
  void localAIStatus().then(value=>{if(active)setAI(value)});
  const timer=window.setInterval(()=>setTick(t=>t+1),15000);
  return ()=>{active=false;window.clearInterval(timer)};
 },[]);
 const {policy}=useOutreach();
 const rows=useMemo(()=>recoveryReviews(state,new Date()).map(row=>{
  const paused=policy.research(row.lead.id,row.task?.contactId||row.source?.contactId);
  return paused&&!row.block?{...row,block:paused}:row;
 }),[state,tick,policy]);
 const term=search.trim().toLowerCase();
 const subset=attention.find(group=>group.key===filter);
 // Keep the Focus company in view without hiding other outstanding checks.
 const visible=rows.filter(r=>(filter==='all'||(filter==='blocked'?!!r.block:subset?subset.matches(r):r.section===filter))&&
  [r.lead.company,r.title,r.source?.text,r.block].join(' ').toLowerCase().includes(term));
 const pinned=visible.findIndex(row=>row.lead.id===reviewId);
 if(pinned>0)visible.unshift(visible.splice(pinned,1)[0]);
 const blocked=rows.filter(r=>r.block).length;
 return <section className="sm-manager" aria-label="Opportunity recovery">
  <div className="page-heading"><div><span className="eyebrow">OPPORTUNITY RECOVERY</span><h1>Sales Manager</h1>
   <p>{rows.length} {rows.length===1?'company':'companies'} to review · {blocked} blocked</p>
  </div><button type="button" className="btn secondary small" onClick={onBack}>All opportunities</button></div>
  <div className="sm-attention" aria-label="Recovery filters">{attention.map(group=>
   <button type="button" aria-pressed={filter===group.key} key={group.key}
    onClick={()=>{setFilter(filter===group.key?'all':group.key);setSearch('')}}>
    <strong>{rows.filter(group.matches).length}</strong>{group.label}
   </button>)}</div>
  <p className="hint">Counts include reserve and can overlap. A deal review is an internal reminder. Only saved commitments carry a promised date.</p>
  <details className="sm-try">
   <summary>Check a note <small>· {ai==='available'?'On-device AI available':'Local rules'}</small></summary>
   <p>Try a buyer update without saving it. Analysis runs in this browser. No downloads or paid AI credits.</p>
   {ai&&ai!=='available'&&<p className="hint">This browser has no ready local AI model. Rule-based checks still work.</p>}
   <label className="field">Buyer note<textarea value={draft} maxLength={4000} rows={3} onChange={ev=>setDraft(ev.target.value)} placeholder="They asked for a comparison on €500k in February."/></label>
   <NoteReview text={draft}/>
   {draft&&<button type="button" className="btn quiet small" onClick={()=>setDraft('')}>Clear note</button>}
  </details>
  <div className="sm-filters">
   <label className="field">Find a review<input type="search" placeholder="Company or evidence" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <label className="field">Review type<select value={filter} onChange={e=>setFilter(e.target.value)}>
    <option value="all">All checks ({rows.length})</option>
    {attention.map(group=><option key={group.key} value={group.key}>{group.label} ({rows.filter(group.matches).length})</option>)}
    {Object.entries(sections).map(([v,label])=><option value={v} key={v}>{label} ({rows.filter(r=>r.section===v).length})</option>)}
    <option value="blocked">Blocked ({blocked})</option>
   </select></label>
  </div>
  {!visible.length?<Empty title={rows.length?'No matching checks':'No open checks found'} detail={rows.length?'Clear your search or change the review type.':'Only evidence recorded in SalesOS can be checked here.'}/>:
   visible.map(r=><ReviewCard row={r} key={r.lead.id} open={()=>onOpen(r.lead.id)} edit={()=>onEdit(r.lead.id)}/>)}
 </section>;
}
