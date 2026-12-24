import {useMemo,useState} from 'react';
import type {State} from '../types';
import {revenueIntelligence,type Breakdown,type OutcomeWindow} from '../lib/revenueIntelligence';
import './RevenueIntelligence.css';

const money=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0});
const date=(day:string)=>new Date(day+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/London'});
const labels:Record<Breakdown,string>={industry:'Industry',opening:'First channel',afterMiss:'After no answer',hedging:'Hedging evidence'};
const metrics=[['conversations','Substantive calls'],['bookings','Meetings booked'],['onboarding','Onboarding'],['trades','First trades']] as const;

export function RevenueIntelligence({state,now,initial='industry'}:{state:State;now:Date;initial?:Breakdown}){
 const [by,group]=useState<Breakdown>(initial),[days,change]=useState<OutcomeWindow>(30);
 const [all,expand]=useState(false);
 const report=useMemo(()=>revenueIntelligence(state,now,days,by),[state,now,days,by]);
 const {total,minimum,rows}=report;
 return <section className="cb-panel ri" aria-label="Revenue intelligence">
  <div className="cb-row">
   <h2>Which companies progress to trade?</h2>
   <label>Follow for <select value={days} onChange={e=>change(Number(e.target.value) as OutcomeWindow)}>
    {[14,30,90].map(n=><option key={n} value={n}>{n} days</option>)}
   </select></label>
  </div>
  <div className="ri-choices">{(Object.keys(labels) as Breakdown[]).map(key=>
   <button type="button" key={key} aria-pressed={key===by} onClick={()=>{group(key);expand(false)}}>{labels[key]}</button>)}</div>
  <p>{by==='afterMiss'?'First follow-up within seven days of an unanswered opening call':'First logged outreach'} · {date(report.start)} – {date(report.end)}. Each company gets {days} calendar days of observation.</p>
  {by==='hedging'&&<p>Only dated hedging research saved by the first contact counts. Missing, unclear or later evidence stays unclassified. A group report alone cannot establish company use.</p>}
  {total.companies>0?<>
   <div className="ri-summary">
    <div><small>Companies</small><b>{total.companies}</b></div>
    {metrics.map(([key,title])=><div key={key}><small>{title}</small><b>{total[key]}</b></div>)}
   </div>
   {report.suggestion?<p className="ri-test">{report.suggestion}</p>:<p>
    {rows.filter(g=>g.companies>=minimum&&g.label!=='Unclassified').length<2?
     'Wait for at least '+minimum+' companies in each of two groups before comparing rates.':
     'These outcomes are too close or sparse to favour a group. Review the last buyer commitment before changing your approach.'}
   </p>}
   <div className="cb-scroll"><table aria-label="Company outcomes by group">
    <thead><tr><th scope="col">{labels[by]}</th><th scope="col">Companies</th>{metrics.map(([key,title])=><th scope="col" key={key}>{title}</th>)}
     {total.priced>0&&<th scope="col">Annual potential now</th>}</tr></thead>
    <tbody>{rows.slice(0,all?rows.length:5).map(r=><tr key={r.label}><th scope="row">{r.label}</th><td>{r.companies}</td>
     {metrics.map(([key])=><td key={key}>{r[key]}{r.companies>=minimum&&<small> · {Number((100*r[key]/r.companies).toFixed(1))}%</small>}</td>)}
     {total.priced>0&&<td>{r.annualEstimate===null?'Unknown':<>{money.format(r.annualEstimate)} <small>· {r.priced} of {r.companies}</small></>}</td>}</tr>)}</tbody>
   </table></div>
   {rows.length>5&&<button className="text-toggle" onClick={()=>expand(!all)}>{all?'Show fewer':'Show all '+rows.length+' groups'}</button>}
  </>:<p>No companies have a complete observation period for this view. Try a shorter window or another grouping.</p>}
  <div className="ri-value">
   <div><small>Realised revenue</small><strong>Unknown</strong><small>SalesOS tracks trade milestones without a settled amount.</small></div>
   <div><small>Current annual potential</small><strong>{total.annualEstimate===null?'Insufficient evidence':money.format(total.annualEstimate)}</strong>
    <small>{total.companies?total.priced+' of '+total.companies+' companies have eligible flows.':'No companies to estimate.'}</small></div>
  </div>
  <details><summary>How to read this · {report.maturing} still in progress</summary>
   <p>Counts are companies. Each column counts a company once. A substantive call requires a meaningful conversation, positive response or meeting booking. A booking can still be awaiting acceptance. Onboarding and first trades need logged stage changes.</p>
   <p>We look back 180 London days and include the start date in each window. {report.maturing} companies need more time, {report.prior} already had a recorded stage advance and {report.duplicates} records were held out as possible duplicates. Industries use the current company profile.</p>
   <p>After no answer uses the next logged channel at the company, including a different contact. Rates appear from {minimum} companies. Suggestions need at least three successes in the leading group and non-overlapping 95% Wilson intervals. The mix of buyers can explain differences between groups.</p>
   <p>Annual potential uses today’s active pipeline for these companies. It includes confirmed recurring flows with a GBP value, addressable share and entered margin. One flow per currency pair is counted. A first trade alone tells us nothing about the amount earned.</p>
  </details>
 </section>;
}
