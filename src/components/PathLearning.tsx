import {useMemo,useState} from 'react';
import type {State} from '../types';
import {pathLearning,type PathCounts} from '../lib/pathLearning';

const columns=[['conversations','Substantive calls'],['bookings','Meetings booked'],['trades','First trades']] as const;
const companies=(n:number)=>n+(n===1?' company':' companies');

export function PathLearning({state,now}:{state:State;now:Date}){
 const report=useMemo(()=>pathLearning(state,now),[state,now]);
 const {total,early,later,minimum}=report;
 const [by,setBy]=useState('sequence');
 const [expanded,expand]=useState(false);
 const sequence=by==='sequence',industry=by==='industry';
 const rows=sequence?report.rows:industry?report.industries:report.roles;
 const visible=industry&&!expanded?rows.filter((r,i)=>i<5||r.label==='Unclassified'):rows;
 const heading=sequence?'First week':industry?'Current industry':'Current title';
 const cell=(row:PathCounts,key:typeof columns[number][0])=>row[key]+
   (row.companies>=minimum?' · '+Number((100*row[key]/row.companies).toFixed(1))+'%':'');
 return <section className="learn-panel" aria-label="Follow-up sequences">
  <div className="learn-heading">
   <div><span className="learn-kicker">Follow-up · 30 days per company</span>
    <h2>What happened after an unanswered first call?</h2></div>
   {total.companies>0&&<select aria-label="Group missed calls by" value={by} onChange={e=>{setBy(e.target.value);expand(false)}}>
    <option value="sequence">Follow-up order</option>
    <option value="role">First contact’s title</option>
    <option value="industry">Company industry</option>
   </select>}
  </div>
  {!total.companies?<p className="learn-note">No complete 30-day results yet. {report.maturing?
    companies(report.maturing)+' still in progress.':'A completed routine first call marked No answer starts the clock.'}</p>:<>
   <p><strong>{companies(total.companies)} over 30 days</strong> · {total.conversations} with substantive calls · {total.bookings} with bookings · {total.trades} with first trades</p>
   {sequence?<>
    <p className="learn-note">During the first week, {companies(early.conversations)} had a substantive call, {early.bookings} booked a meeting and {early.trades} made a first trade.</p>
    {later.companies>0?<p className="learn-note">For {companies(later.companies)} still in cold outreach, compare the first two follow-ups in days 1–7 with outcomes in days 8–30.</p>:
     <p className="learn-note">No companies left to compare after excluding early responses, commitments and unclear timing.</p>}
    {report.suggestion&&<p className="learn-hint">{report.suggestion}</p>}
   </>:<p className="learn-note">{industry?'All 30 days, grouped by the company’s current industry. Unclassified includes companies without a known industry.':
    'All 30 days, grouped by the first contact’s current saved title. A colleague may have taken the later call.'}</p>}
   {!!rows.length&&<div className="learn-scroll">
    <table className="learn-table" aria-label={sequence?'Company outcomes on days 8 to 30':'30-day company outcomes by '+heading.toLowerCase()}>
     <thead><tr><th scope="col">{heading}</th><th scope="col">Companies</th>
      {columns.map(([key,label])=><th scope="col" key={key}>{label}</th>)}</tr></thead>
     <tbody>{visible.map(row=><tr key={row.label}><th scope="row">{row.label}</th><td>{row.companies}</td>
      {columns.map(([key])=><td key={key}>{cell(row,key)}</td>)}</tr>)}</tbody>
    </table>
   </div>}
   {industry&&(expanded||visible.length<rows.length)&&<button type="button" className="text-toggle" aria-expanded={expanded}
    onClick={()=>expand(!expanded)}>{expanded?'Show fewer industries':'Show all '+rows.length+' industries'}</button>}
   {!!rows.length&&<p className="learn-note">Rates appear from {minimum} companies per row. Buyer mix can explain differences.</p>}
  </>}
  <details className="learn-note">
   <summary>How this works · {report.maturing} still in progress</summary>
   <p>First logged outreach must be a routine call from {report.start} to {report.end}, London dates. Day 1 starts with the missed call. We count each company once per outcome. Only logged calls and confirmed email or LinkedIn actions count as outreach.</p>
   <p>A substantive call records a meaningful conversation, interest or a meeting booking. Bookings can still await acceptance. A first trade requires a logged stage advance.</p>
   <p>{report.prior} openings had prior activity, a warm task or conflicting evidence. {report.unsupported} lacked a matching routine task or came from Friday Mode. {report.duplicates} records had possible duplicates. {report.ambiguous} histories had unclear timing. The sequence comparison leaves out {companies(report.earlyStops)} with early responses, commitments, progress or unclear call evidence.</p>
   <p>Suggestions need two follow-up orders with at least {minimum} companies each, at least three successes in the leading group and separate 95% Wilson intervals. Buyer instructions and agreed timings always come first.</p>
  </details>
 </section>;
}
