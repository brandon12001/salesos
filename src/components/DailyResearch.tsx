import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {cloud} from '../lib/cloud';
import type {Lead,State} from '../types';
import {leadFactory} from '../lib/leadFactory';
import {profile,readFindings,type Finding,type Profile,type ResearchRow} from '../lib/dailyResearch';
import './DailyResearch.css';

import {useOutreach} from './Outreach';
import type {Feed} from '../lib/outreach';
const empty:Feed={rows:new Map(),status:'local'};
const Research=createContext<Feed>(empty);
export const useDailyFeed=()=>useContext(Research);

export function DailyResearch({userId,children}:{userId?:string;children:ReactNode}){
 const [feed,setFeed]=useState<Feed>(userId?{rows:new Map(),status:'loading'}:empty);
 useEffect(()=>{
  const client=cloud;
  if(!client||!userId)return;
  let closed=false,busy=false,last=0;
  async function refresh(){
   if(busy||document.hidden||Date.now()-last<300000)return;
   busy=true;
   try{
    const rows=new Map<string,ResearchRow>();
    const size=250;
    for(let start=0;!closed;start+=size){
     const {data,error}=await client!.from('salesos_daily_research')
      .select('lead_id,company,company_number,checked_on,people_checked_on,items')
      .eq('user_id',userId!).order('lead_id').range(start,start+size-1);
     if(error||!data)throw Error('Read unavailable');
     for(const row of data)rows.set(row.lead_id,row);
     if(data.length<size)break;
    }
    if(!closed){last=Date.now();setFeed({rows,status:'ready'})}
   }catch{if(!closed)setFeed(prev=>({...prev,status:'error'}))}
   finally{busy=false}
  }
  const timer=setInterval(refresh,900000);
  void refresh();
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{closed=true;clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[userId]);
 return <Research.Provider value={feed}>{children}</Research.Provider>;
}

function Source({item}:{item:Finding}){
 return <a href={item.url} target="_blank" rel="noreferrer noopener">Source · {item.date}</a>;
}
function Alerts({p,contactId}:{p:Profile;contactId?:string}){
 const issues=p.flags.filter(r=>!contactId||r.contact.id===contactId);
 if(!p.alert&&!issues.length)return null;
 return <div className="dr-warning" role="note"><strong>Check before outreach</strong>
  {p.alert&&<div>{p.alert.fact} <Source item={p.alert}/></div>}
  {issues.map(r=>{
   const f=r.warning||(r.role?.review?r.role:r.office)!;
   return <div key={r.contact.id}>{r.contact.name} · {f.fact} <Source item={f}/></div>;
  })}
 </div>;
}
export function ResearchCard({state,lead,now,compact=false,contactId,question=false}:{
 state:State;lead:Lead;now:Date;compact?:boolean;contactId?:string;question?:boolean
}){
 const feed=useContext(Research);
 const {policy}=useOutreach();
 const p=profile(state,lead,feed.rows.get(lead.id),now);
 if(p.excluded)return null;
 const {brief,registry}=p;
 const paused=policy.checks.get(lead.id)?.some(c=>policy.open(c)&&(!contactId||!c.contactId||contactId===c.contactId));
 const people=contactId?p.people.filter(r=>r.contact.id===contactId):p.people;
 if(compact&&!brief&&!registry&&!people.some(r=>r.role||r.warning||r.office)&&!p.alert)return null;
 const title=compact?'Company & people':'Public research';
 return <div className="dr">
  {compact&&paused&&<Alerts p={p} contactId={contactId}/>}
  <details open={!compact}>
   <summary>{title} · {p.companyFresh?'Business source checked':p.gap}</summary>
   {feed.status==='error'&&<small>Refresh failed. Check sources before use.</small>}
   {brief&&<div className="dr-item"><b>{brief.fact}</b> <Source item={brief}/>
    {!p.companyFresh&&<small>Business evidence is at least 30 days old.</small>}
    {question&&brief.question&&p.companyFresh&&!p.hasAlert&&p.peopleAllowed&&<div>Discovery question · {brief.question}</div>}
   </div>}
   {registry&&(!registry.review||!paused)&&<div className="dr-item">{registry.fact} <Source item={registry}/></div>}
   {people.map(({contact,role,office,authority,roleFresh})=><div className="dr-item" key={contact.id}>
    <b>{contact.name}</b> · {contact.title||'Title missing'}
    {role?<div>{roleFresh?'Published role':'Older role evidence'} · {role.fact} <Source item={role}/></div>:<small>No independent job title check</small>}
    {office&&<div>Register name match · {office.fact} <Source item={office}/></div>}
    <small>{authority?'Decision-maker recorded in SalesOS':'FX authority unconfirmed'}</small>
   </div>)}
   {!compact&&<small>Public evidence can be historical. Dates show when sources were checked. A register match cannot establish employment or buying authority.</small>}
  </details>
 </div>;
}

export function ResearchOverview({state,now,select}:{state:State;now:Date;select:(id:string)=>void}){
 const {rows,status}=useContext(Research);
 const {policy}=useOutreach();
 const profiles=useMemo(()=>state.leads.map(l=>profile(state,l,rows.get(l.id),now)),[state,rows,now]);
 const pool=profiles.filter(p=>!p.excluded),people=pool.flatMap(p=>p.people);
 const candidates=leadFactory(state).candidates.map(c=>({c,f:readFindings(c,rows.get(c.id),now).find(i=>i.kind==='registry'||i.kind==='warning')})).filter(x=>!!x.f);
 const flagged=(f?:Finding)=>!!f?.review||f?.kind==='warning';
 const [group,choose]=useState('flags'),[term,search]=useState(''),[limit,more]=useState(8);
 const groups:Record<string,[string,(p:Profile)=>boolean]>={
  flags:['Check first',p=>policy.mismatch.has(p.lead.id)||!!policy.checks.get(p.lead.id)?.some(policy.open)],
  fresh:['Business evidence',p=>p.companyFresh],
  missing:['Needs fresh evidence',p=>!p.companyFresh],
  titles:['Published roles',p=>p.people.some(r=>r.roleFresh)],
  gaps:['Role gaps',p=>p.people.some(r=>!r.roleFresh)],
  authority:['FX owner unknown',p=>p.peopleAllowed&&!p.people.some(r=>r.authority)]
 };
 const result=pool.filter(p=>groups[group][1](p)&&[p.lead.company,p.brief?.fact,...p.people.map(r=>r.contact.name)].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
 const latest=[...rows.values()].map(r=>r.checked_on).sort().at(-1);
 return <section className="cb-panel">
  <div className="cb-row"><h2>Daily research · Whole book</h2>
   <small>{status==='loading'?'Loading sources…':status==='error'?'Refresh failed · coverage may be incomplete':status==='local'?'Local workspace':latest?'Last review · '+latest:'Awaiting first review'}</small>
  </div>
  <p>{pool.length} companies in scope · {profiles.length-pool.length} paused. Of {people.length} eligible contacts, {people.filter(r=>r.roleFresh).length} have recent public role evidence and {people.filter(r=>r.authority).length} are recorded decision-makers. A review counts as recent for 30 days.</p>
  <div className="dr-filters">{Object.entries(groups).map(([key,[name,match]])=>
   <button key={key} aria-pressed={group===key} onClick={()=>{choose(key);search('');more(8)}}>{name} <b>{pool.filter(match).length}</b></button>)}</div>
  <input aria-label="Search daily research" type="search" placeholder="Find a company, person or fact" value={term} onChange={e=>{search(e.target.value);more(8)}}/>
  <div className="dr-results">{!result.length?<small>No matching records in this group.</small>:result.slice(0,limit).map(p=>
   <button key={p.lead.id} onClick={()=>select(p.lead.id)}><b>{p.lead.company}</b>
    <span>{p.alert?.fact||p.flags[0]?.warning?.fact||p.gap}</span></button>)}</div>
  {result.length>limit&&<button className="text-toggle" onClick={()=>more(limit+16)}>Show more · {result.length-limit} remaining</button>}
  {!!candidates.length&&<details className="dr"><summary>Candidate checks · {candidates.length} reviewed · {candidates.filter(x=>flagged(x.f)).length} flagged</summary>
   {candidates.sort((a,b)=>Number(flagged(b.f))-Number(flagged(a.f))).map(({c,f})=><div className="dr-item" key={c.id}><b>{c.company}</b> · {f!.fact} <Source item={f!}/></div>)}</details>}
 </section>;
}
