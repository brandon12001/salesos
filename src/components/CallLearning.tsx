import {useMemo,useState} from 'react';
import type {State} from '../types';
import {callLearning} from '../lib/callLearning';

export function CallLearning({state,now}:{state:State;now:Date}){
  const report=useMemo(()=>callLearning(state,now),[state,now]);
  const [selected,select]=useState('');
  const row=report.rows.find(r=>(r.role||'other')===selected)||report.rows[0];
  const tally=(count:number,known:number)=>!known?'—':count+'/'+known+
    (known>=report.minimum?' · '+Number((count*100/known).toFixed(1))+'%':'');
  const enough=row?.bands.filter(b=>b.known>=report.minimum).length>=2;
  return <section className="learn-panel" aria-label="Call timing">
    <div className="learn-heading">
      <div><span className="learn-kicker">Call timing · 90 complete days</span>
        <h2>When do calls turn into conversations?</h2></div>
      {row&&<select aria-label="Call timing by role" value={row.role||'other'} onChange={e=>select(e.target.value)}>
        {report.rows.map(r=><option key={r.role||'other'} value={r.role||'other'}>
          {r.role||'Other or unknown'} · {r.companies}
        </option>)}
      </select>}
    </div>
    {!row?<p className="learn-note">No completed routine calls to compare yet. Log call outcomes to build a sample.</p>:<>
      <p className={row.hint?'learn-hint':'learn-note'}>{row.hint||(!row.role?
        'No timing suggestion for other or unknown roles.':enough?
        'No clear difference in substantive calls for this role.':
        'Too early to suggest a time. Two windows each need outcomes from at least '+report.minimum+' companies in this role.')}</p>
      <div className="learn-scroll">
        <table className="learn-table" aria-label="First routine calls by London time">
          <thead><tr><th scope="col">London time</th><th scope="col">Picked up</th>
            <th scope="col">Substantive</th><th scope="col">Unclear</th></tr></thead>
          <tbody>{row.bands.map(b=><tr key={b.label}><th scope="row">{b.label}</th>
            <td>{tally(b.pickedUp,b.known)}</td><td>{tally(b.meaningful,b.known)}</td><td>{b.unknown}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
    <details className="learn-note">
      <summary>How this works · {report.companies} {report.companies===1?'company':'companies'} across all roles</summary>
      <p>First routine call per company from {report.start} to {report.end}. We use the imported call time when available, otherwise the time logged. We leave out promises, callback retries and Friday Mode.</p>
      <p>Roles use the contact’s current saved title. Anyone can pick up, including a gatekeeper. Substantive means a meaningful conversation, an interested response or a meeting booked. Both figures use calls with clear outcomes.</p>
      <p>Suggestions compare the same role across windows with at least {report.minimum} known outcomes each. The leading window needs at least three substantive calls and a gap of 10 percentage points or more. We check that 95% Wilson intervals stay separate even if all unclear outcomes favour the other window.</p>
      <p>The pattern may reflect who you called. Agreed times always come first.</p>
    </details>
  </section>;
}
