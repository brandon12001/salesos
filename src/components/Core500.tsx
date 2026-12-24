import {lazy,Suspense,useEffect,useMemo,useState} from 'react';
import type {Lead,State} from '../types';
import {BOOK_TARGET,coreBook,type BookRow,type CoreBook} from '../lib/coreBook';
import type {BookCoverage} from '../lib/bookCoverage';
import {ResearchCard,ResearchOverview} from './DailyResearch';
import {ContactPanel,PausedWork,useOutreach} from './Outreach';
import {RevenueIntelligence} from './RevenueIntelligence';
import {AdaptiveHint} from './AdaptivePlan';
import {BookCompare} from './BookCompare';
import {BookCoach} from './BookCoach';
import {Icon} from './UI';
import './Core500.css';

import type {SaveLearning} from '../lib/weeklyLearning';
const WeeklyReview=lazy(()=>import('./WeeklyReview'));

type Props={
 saveLearning:SaveLearning;
 state:State; onFocus:()=>void; onOpen:(id:string)=>void; onReview:(id:string)=>void;
 onEvidence:(l:Lead)=>void; onFX:(l:Lead)=>void; onQueue:(l:Lead)=>void;
};
const date=(d:string)=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Europe/London'});
const ratio=(n:number,d:number)=>d?Math.round(n*100/d)+'%':'—';
const groups:Record<string,[string,(r:BookRow)=>boolean]>={
 core:['Core companies',r=>r.member],
 recover:['Buyer reviews',r=>!!r.review||r.duePromise],
 due:['Commitments due',r=>r.duePromise],
 touched:['Any channel logged',r=>r.member&&r.touched>0],
 untouched:['No touch this week',r=>r.member&&!r.touched],
 partial:['One or two channels logged',r=>r.member&&r.touched>0&&r.touched<3],
 complete:['All three logged',r=>r.member&&r.touched===3],
 nocall:['No call logged',r=>r.member&&!r.week?.call],
 noemail:['No email logged',r=>r.member&&!r.week?.email],
 nolinkedin:['No LinkedIn logged',r=>r.member&&!r.week?.linkedin],
 liGap:['Likely £1m+ · LinkedIn gap',r=>r.quality.likely&&r.lead.status==='Active'&&r.quality.crm!=='hold'&&r.quality.phone&&r.quality.email&&!r.quality.linkedin],
 strongest:['Buyer or FX evidence',r=>r.quality.rank<=3],
 source:['International evidence',r=>r.quality.rank===4],
 repair:['Core missing a channel',r=>r.member&&!!r.missing.length],
 ownership:['Core needs clearance',r=>r.member&&r.quality.crm!=='cleared'],
 reserve:['Reserve candidates',r=>r.quality.reserve&&r.candidate],
 research:['Research needed',r=>r.quality.rank===5],
 dupe:['Possible duplicates',r=>r.quality.duplicate],
 held:['On hold or excluded',r=>r.quality.excluded||r.quality.crm==='hold'],
 all:['All company records',()=>true]
};
const dimensions:Record<string,[string,(r:BookRow)=>boolean]>={
 identity:['Company number',r=>r.quality.companyNumber],
 description:['Business description',r=>r.quality.description],
 country:['Countries',r=>r.quality.countries],
 evidence:['International activity',r=>r.quality.international],
 link:['Source link',r=>r.quality.source],
 currency:['Currency recorded',r=>r.quality.currency],
 hedge:['Hedging evidence',r=>r.quality.hedging],
 flow:['Confirmed FX flow',r=>r.quality.confirmedFX],
 provider:['Provider',r=>r.quality.provider],
 timing:['Payment timing',r=>r.quality.paymentTiming],
 phone:['Phone',r=>r.quality.phone],
 email:['Email',r=>r.quality.email],
 linkedin:['LinkedIn profile',r=>r.quality.linkedin],
 connected:['LinkedIn connection',r=>r.quality.linkedinConnected]
};

function Results({coverage:c}:{coverage:BookCoverage}){
 const {current:w,previous:p,sectors}=c;
 const [metric,sort]=useState<'companies'|'positive'|'meetings'|'firstTrades'>('companies');
 const list=sectors.slice().sort((a,b)=>b[metric]-a[metric]);
 const report=(v:typeof p)=><tr key={v.start}><th scope="row">{date(v.start)} – {date(v.end)}</th>
  <td>{v.companies}</td><td>{v.calls}</td><td>{v.emails}</td><td>{v.linkedin}</td><td>{v.conversations}</td>
  <td>{v.positive}</td><td>{v.meetings}</td><td>{v.firstTrades}</td></tr>;
 return <section className="cb-panel">
  <h2>Whole book · Weekly outcomes</h2><p>Each company counts once per column. An unanswered dial counts as an attempt. Opening or copying a draft earns no credit.</p>
  <div className="cb-scroll"><table><thead><tr>{['Week','Companies','Calls','Email','LinkedIn','Conversations','Interest','Booked','First trade'].map(x=><th key={x}>{x}</th>)}</tr></thead>
   <tbody>{report(w)}{report(p)}</tbody></table></div>
  <div className="cb-row"><h2>Industry conversion · 28 days</h2>
   <label>Sort by <select value={metric} onChange={e=>sort(e.target.value as typeof metric)}>
    <option value="companies">Companies</option><option value="positive">Interest</option>
    <option value="meetings">Bookings</option><option value="firstTrades">First trades</option>
   </select></label></div>
  <p>{date(c.sectorStart)} – {date(c.today)} · Outcomes recorded from the first logged attempt in the period. Rates use companies attempted. Below {c.minimumSample} companies, only counts are shown.</p>
  {!list.length?<p>No outreach logged for this period.</p>:<div className="cb-scroll"><table><thead><tr>{['Industry','Companies','Attempts','Conversations','Interest','Booked','First trade'].map(x=><th key={x}>{x}</th>)}</tr></thead>
   <tbody>{list.map(s=><tr key={s.industry}><th scope="row">{s.industry}</th><td>{s.companies}</td><td>{s.attempts}</td>
    {[s.conversations,s.positive,s.meetings,s.firstTrades].map((v,i)=><td key={i}>{v}{!s.lowSample&&<small> · {ratio(v,s.companies)}</small>}</td>)}</tr>)}</tbody></table></div>}
  <p>Conversations include substantive calls, callbacks requested, bookings and negative decisions. Interest includes recorded positive responses, evidenced readiness gains after a discussion and bookings. Results can overlap. Booked meetings may still be awaiting attendance. These figures cannot identify which touch caused a sale.</p>
 </section>;
}

function Intelligence({book,choose}:{book:CoreBook;choose:(key:string,gap?:string)=>void}){
 const [scope,setScope]=useState('core');
 const rows=book.rows.filter(groups[scope][1]);
 return <section className="cb-panel">
  <div className="cb-row"><h2>What we know · {rows.length} companies</h2>
   <select aria-label="Evidence scope" value={scope} onChange={e=>setScope(e.target.value)}>
    {['core','strongest','reserve','all'].map(key=><option key={key} value={key}>{groups[key][0]}</option>)}
   </select></div>
  <p>Select a gap to see exactly which records need work. A source or country alone cannot establish annual FX. A channel can be unverified or belong to a different contact.</p>
  <div className="cb-data">{Object.entries(dimensions).map(([key,[name,match]])=>{
   const count=rows.filter(match).length;
   return <button key={key} type="button" disabled={count===rows.length} onClick={()=>choose(scope,key)}>
    <span>{name}</span><strong>{count} / {rows.length}</strong><progress value={count} max={Math.max(1,rows.length)}/>
    <small>{rows.length-count} missing</small></button>;
  })}</div>
  <p>Missing hedging evidence can mean unknown, group-only evidence, natural offsets or an explicit negative. Check the source before drawing conclusions.</p>
 </section>;
}
function Details({row:r,props,now,plan}:{row:BookRow;props:Props;now:Date;plan:CoreBook['plan']}){
 const {lead:l,quality:q,week:w,review}=r;
 const channel=(name:string,logged:boolean|undefined,present:boolean,verified:boolean)=>
  <div><span>{name}</span><b>{logged?'✓ Logged':'— No log'}</b><small>{present?verified?'Verified':'Unverified':'Missing'}</small></div>;
 return <article className="cb-panel cb-detail" aria-label="Company intelligence">
  <div className="cb-row"><span className="cb-tier">{q.tier}</span><small>{q.reserve?'Reserve · ':''}{l.stage}</small></div>
  <h2>{l.company}</h2><p>{q.reason}</p>
  {r.blocked&&r.blocked!==review?.title&&<p className="cb-warning"><strong>Check first</strong> · {r.blocked}</p>}
  {review&&<div className="cb-alert"><strong>{review.title}</strong> · {review.action}
   <button className="text-toggle" onClick={()=>props.onReview(l.id)}>Review evidence</button></div>}
  <ContactPanel state={props.state} lead={l}/>
  {!r.blocked&&<AdaptiveHint plan={plan} leadId={l.id}/>}
  <ResearchCard state={props.state} lead={l} now={now} question={!r.promise&&!review&&!q.duplicate&&!q.excluded&&l.stage==='Prospecting'&&!l.lastMeaningfulAt}/>
  <div className="cb-routes">{channel('Phone',w?.call,q.phone,q.phoneVerified)}{channel('Email',w?.email,q.email,q.emailVerified)}{channel('LinkedIn',w?.linkedin,q.linkedin,q.linkedinVerified)}</div>
  {q.linkedin&&!q.linkedinConnected&&<small>Profile on file · No connection recorded</small>}
  <div className="cb-facts">
   <span>Hedging</span><b>{q.hedgeStatus}</b>
   <span>Currencies</span><b>{q.currency?l.currenciesConfirmed:'Unconfirmed'}</b>
   <span>Annual FX</span><b>{q.likely?'Likely £1m+ · unconfirmed':q.confirmedAnnual?'Confirmed £1m+':'Unknown'}</b>
   <span>FX flow</span><b>{q.confirmedFX?'Confirmed in discovery':'Unconfirmed'}</b>
   <span>Provider</span><b>{q.provider?l.fx.provider:'Unknown'}</b>
   <span>Payment timing</span><b>{q.paymentTiming?l.fx.paymentTiming:'Unknown'}</b>
  </div>
  <p><strong>Next gap</strong> · {q.gap}</p>
  <details><summary>Company background and research</summary><p>{l.businessDescription||'Description missing'}</p>
   <p>{l.countriesMentioned||'Countries unknown'}</p><p>{l.internationalActivityEvidence||'No recorded international finding'}</p>
   <small>{l.descriptionVerification||'Review date unknown'}</small></details>
  {q.duplicate?<p className="cb-warning">Resolve the company identity before using the coach.</p>:
   <BookCoach state={props.state} lead={l} review={review} now={now}/>}
  <div className="cb-buttons"><button className="btn secondary small" onClick={()=>props.onOpen(l.id)}>Open prospect</button>
   {!q.excluded&&!q.suppressed&&q.crm!=='hold'&&!q.duplicate&&<>
    {!q.reserve&&<button className="btn secondary small" onClick={()=>props.onEvidence(l)}>Evidence &amp; clearance</button>}
    <button className="btn secondary small" onClick={()=>props.onFX(l)}>FX discovery</button>
    <button className="btn secondary small" onClick={()=>props.onQueue(l)}>Review classification</button>
   </>}
  </div>
 </article>;
}

const pageSize=16;
export function Core500(props:Props){
 const [tick,setTick]=useState(0);
 const now=useMemo(()=>new Date(),[props.state,tick]);
 useEffect(()=>{
  const sync=()=>setTick(t=>t+1),timer=setInterval(sync,30000);
  window.addEventListener('focus',sync);
  return ()=>{clearInterval(timer);window.removeEventListener('focus',sync)};
 },[]);
 const {policy}=useOutreach();
 const book=useMemo(()=>coreBook(props.state,now,undefined,undefined,policy),[props.state,now,policy]);
 const {members,coverage,channels,covered,allThree}=book;
 const [view,setView]=useState('plan'),[group,setGroup]=useState('core'),[gap,setGap]=useState(''),
  [term,setTerm]=useState(''),[id,setId]=useState(''),[page,setPage]=useState(0);
 const choose=(key:string,missing='')=>{setGroup(key);setId('');setPage(0);setGap(missing);setTerm('');setView('plan')};
 const filtered=book.rows.filter(r=>groups[group][1](r)&&(!gap||!dimensions[gap][1](r))&&
  [r.lead.company,r.lead.companyNumber,r.lead.countriesMentioned,r.lead.standardisedIndustry,r.quality.tier].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
 const part=Math.min(page,Math.max(0,Math.ceil(filtered.length/pageSize)-1));
 const shown=filtered.slice(pageSize*part,pageSize*(part+1)),selected=shown.find(r=>r.lead.id===id)||shown[0];
 const metric=(label:string,key:string,value:number,sub:string)=><button onClick={()=>choose(key)}><span>{label}</span><strong>{value}</strong><small>{sub}</small></button>;
 const week=coverage.current;
 return <div className="page-content cb" aria-label="Core 500 weekly plan">
  <div className="cb-row"><div><span className="eyebrow">WEEKLY PLAN · {date(week.start)} – {date(week.end)} · LONDON</span>
   <h1>Core 500</h1></div>
   <button className="btn primary" onClick={props.onFocus}><Icon name="bolt" size={17}/> Start Core Focus</button>
  </div>
  <div className="cb-metrics">
   {metric('Core companies','core',members.length,(BOOK_TARGET-members.length)+' spaces to 500')}
   {metric('Any channel logged','touched',covered,(members.length-covered)+' untouched')}
   {metric('All three logged','complete',allThree,book.missingTouches+' channel gaps')}
   {metric('Commitments due','due',book.due.length,'Across the whole book')}
  </div>
  <div className="cb-tabs">{[['plan','Weekly plan'],['data','Database intelligence'],['results','Conversion'],['learning','Weekly review'],['compare','Compare names']].map(([k,name])=>
   <button key={k} aria-pressed={view===k} onClick={()=>setView(k)}>{name}</button>)}</div>
  {view==='learning'?<Suspense fallback={<p>Opening your weekly review…</p>}><WeeklyReview state={props.state} now={now} save={props.saveLearning}/></Suspense>:view==='compare'?<BookCompare rows={book.rows} onOpen={props.onOpen}/>:view==='results'?<><RevenueIntelligence state={props.state} now={now}/><Results coverage={coverage}/></>:view==='data'?<><PausedWork state={props.state}/><ResearchOverview state={props.state} now={now} select={key=>{
    choose('all');setPage(Math.max(0,Math.floor(book.rows.findIndex(r=>r.lead.id===key)/pageSize)));setId(key);
   }}/><Intelligence book={book} choose={choose}/></>:<>
   <section className="cb-panel cb-plan">
    <div className="cb-row"><h2>Weekly coverage</h2><small>{book.ready} with three routes and no flagged block</small></div>
    <div className="cb-progress">{([['Calls','nocall',channels.calls],['Email','noemail',channels.emails],['LinkedIn','nolinkedin',channels.linkedin]] as const).map(([label,key,n])=>
     <button key={key} onClick={()=>choose(key)}><span>{label}</span><b>{n} / {members.length}</b><progress value={n} max={Math.max(members.length,1)}/></button>)}</div>
    <div className="cb-links">{['recover','ownership','repair','reserve','liGap','dupe'].map(k=><button key={k} className="text-toggle" onClick={()=>choose(k)}>{groups[k][0]} · {book.rows.filter(groups[k][1]).length}</button>)}</div>
    <details><summary>How the list and weekly counts work</summary>
     <p>Up to 500 active companies, ranked by buyer interest, confirmed FX, reviewed likely £1m+ FX, then sourced international activity. Within each tier, recent evidence and actual response history help decide the order. The last group needs qualification. Company evidence sets membership. Missing routes and expired checks stay visible for repair. Suspected duplicates, holds, exclusions and reserve candidates stay separate.</p>
     <p>Each member counts once per channel, Monday to Sunday. A no-answer is an attempt. Emails and LinkedIn requests or messages need a logged send. A profile is no guarantee of connection. Figures update as membership changes.</p>
     <p>Core Focus respects the current Focus filters and saved dates. Commitments and commercial follow-ups take priority. It then favours untouched companies and channels. Gaps never create tasks or permission to contact anyone.</p>
    </details>
   </section>
   <div className="cb-search">
    <select aria-label="Company group" value={group} onChange={e=>choose(e.target.value)}>{Object.entries(groups).map(([key,[label,test]])=>
      <option key={key} value={key}>{label} ({book.rows.filter(test).length})</option>)}</select>
    <input aria-label="Search companies" type="search" placeholder="Search this group by company, country or industry" value={term} onChange={e=>{setTerm(e.target.value);setPage(0);setId('')}}/>
   </div>
   {gap&&<button className="text-toggle" onClick={()=>choose(group)}>Missing · {dimensions[gap][0]} × Clear filter</button>}
   {!selected?<div className="cb-panel"><h2>No matching companies</h2><p>Check the full pool for missing evidence or clearance.</p>
    <button className="btn secondary small" onClick={()=>choose('all')}>Show full pool</button></div>:
   <div className="cb-grid"><div className="cb-list">
    <div className="cb-row"><small>{part*pageSize+1}–{part*pageSize+shown.length} of {filtered.length}</small>
     <div className="cb-buttons"><button className="btn secondary small" disabled={!part} onClick={()=>setPage(part-1)}>Previous</button><button className="btn secondary small" disabled={pageSize*(part+1)>=filtered.length} onClick={()=>setPage(part+1)}>Next</button></div></div>
    <div className="cb-choices">{shown.map(row=><button key={row.lead.id} aria-pressed={row===selected} onClick={()=>setId(row.lead.id)}>
     <b>{row.lead.company}</b><small>{row.touched}/3</small><span>{row.why}</span></button>)}</div>
   </div><Details plan={book.plan} row={selected} props={props} now={now} key={selected.lead.id}/></div>}
  </>}
 </div>;
}
