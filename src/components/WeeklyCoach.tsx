import {useMemo,useState} from 'react';
import type {State} from '../types';
import {coachCheck} from '../lib/bookCoach';
import {weeklyCoach} from '../lib/weeklyCoach';
import {NoteReview} from './NoteReview';

export function WeeklyCoach({state,now}:{state:State;now:Date}){
 const [days,range]=useState<7|30>(7);
 const {start,today,companies,drill,examples,counts}=useMemo(()=>weeklyCoach(state,now,days),[state,now,days]);
 return <section className="learn-panel" aria-label="Weekly sales coach">
  <div className="learn-heading">
   <div><span className="learn-kicker">Weekly coach</span>
    <h2>{drill?.title||'Conversation review'}</h2></div>
   <select aria-label="Coach review period" value={days} onChange={e=>range(e.target.value==='30'?30:7)}>
    <option value="7">Last 7 days</option><option value="30">Last 30 days</option>
   </select>
  </div>
  {drill?<>
   <p><strong>{drill.label} · {drill.count} of {drill.checked} checked</strong>{drill.count===1?' · Single example only':''}</p>
   <p className="learn-hint">“{drill.question}”</p>
   <p>{drill.practice}</p>
   <p className="learn-note">The record can miss things you asked. Use this for practice only.</p>
  </>:<p className="learn-note">{companies?'No gaps found in the checks below.':
   'No eligible conversations to review yet. Missed calls and brief answers don’t count.'}</p>}
  <details className="learn-note">
   <summary>Review evidence · {companies} {companies===1?'company':'companies'}</summary>
   <p>Latest meaningful call with a known contact per active company, {start} to {today} in London. We skip refusals, contact restrictions and requests to wait.</p>
   {companies>0&&<>
    <div className="learn-scroll">
     <table className="learn-table" aria-label="Weekly conversation checks">
      <thead><tr><th scope="col">Record gap</th><th scope="col">Missing</th><th scope="col">Checked</th></tr></thead>
      <tbody>{counts.filter(c=>c.checked).map(c=><tr key={c.key}><th scope="row">{c.label}</th><td>{c.count}</td><td>{c.checked}</td></tr>)}</tbody>
     </table>
    </div>
    <p>Only a dated commitment saved from the call onwards counts here. Routine tasks don’t count. Discovery checks look for clues in early conversations and saved FX fields. Payment timing needs a flow clue first.</p>
    {examples.map(e=><details key={e.id}>
     <summary>{e.company} · {e.outcome} · {e.day}{drill&&!e.gaps.includes(drill.key)?' · For comparison':''}</summary>
     {e.text?<>
      <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{e.text}</p>
      <NoteReview text={e.text} showHint={false} coachCheck={coachCheck}/>
     </>:<p>No call note saved.</p>}
    </details>)}
   </>}
  </details>
 </section>;
}
