import {useId, useMemo, useState} from 'react';
import type {Lead, State} from '../types';
import {leadSource, sourceOptions, sourceResults} from '../lib/leadSources';

export type SaveLeadSource = (id: string, value: string, expected: string) => string | void;

export function LeadSourceEditor({state, lead, onSave}: {state: State; lead: Lead; onSave: SaveLeadSource}) {
  const saved = leadSource(state, lead);
  const [value, setValue] = useState(saved);
  const [error, setError] = useState('');
  const id = useId();
  return <section className="panel stack">
    <label className="field">Lead source
      <input list={id} maxLength={100} value={value} placeholder="How did you find this company?" onChange={event => setValue(event.target.value)}/>
    </label>
    <datalist id={id}>{sourceOptions(state).map(option => <option key={option} value={option}/>)}</datalist>
    <div><button type="button" className="btn secondary small" disabled={value.trim() === saved} onClick={() => {
      const failure = onSave(lead.id, value, saved);
      setError(failure || '');
    }}>Save lead source</button></div>
    {error && <p role="alert" className="form-error">{error}</p>}
  </section>;
}

function result(count: number, total: number) {
  return total ? `${count} (${Math.round(100 * count / total)}%)` : '—';
}

export function LeadSourceResults({state}: {state: State}) {
  const rows = useMemo(() => sourceResults(state, new Date()), [state]);
  if (!rows.length) return null;
  return <section className="panel stack"><h2>Lead source results</h2>
    <div className="table-wrap"><table className="data-table">
      <thead><tr><th>Source</th><th>Companies</th><th>Likely or confirmed £1m+ FX</th><th>Called</th><th>Spoken to</th><th>Meeting booked</th><th>First trade</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.source}><th scope="row">{row.source || 'Source unrecorded'}</th>
        <td>{row.companies}</td><td>{result(row.fit, row.companies)}</td><td>{row.called}</td>
        <td>{result(row.spoke, row.called)}</td><td>{result(row.meetings, row.companies)}</td><td>{result(row.trades, row.companies)}</td>
      </tr>)}</tbody>
    </table></div>
    <small>Each company counts once. Spoken-to rates use companies called. FX fit, meetings and trades use all companies from that source, including Reserve.</small>
  </section>;
}
