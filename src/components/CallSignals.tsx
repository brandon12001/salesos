import type {ResearchBrief} from '../lib/researchBrief';
import {websiteUrl} from '../lib/companyResearch';

function CallCountries({countries}: {countries: string}) {
  const names = countries.split(/[;\n]/).map(name => name.trim()).filter(Boolean);
  const first = names.slice(0, 4).join(' · ');
  if (names.length <= 4) return <>{first || 'None recorded'}</>;
  return <details key={countries}>
    <summary>{first} <span>+{names.length - 4} more</span></summary>
    {names.slice(4).join(' · ')}
  </details>;
}

export function CallSignals({brief, countries}: {brief: ResearchBrief; countries: string}) {
  const {hedge, scale, currencies} = brief;
  const currencyLabel = currencies.slice(0, 4).join(' · ') + (currencies.length > 4 ? ' +' + (currencies.length-4) : '');
  return <dl className="call-signals" aria-label="Cold call signals">
    <div><dt>Hedging evidence</dt><dd className={'signal-'+hedge.tone}><span aria-hidden="true">{hedge.mark}</span><span>{hedge.label}</span></dd></div>
    <div><dt>Annual FX</dt><dd className={'signal-'+scale.tone}><span aria-hidden="true">{scale.mark}</span><span>{scale.label}</span></dd></div>
    <div><dt>Known currencies</dt><dd>{currencyLabel || 'Unknown'}</dd></div>
    <div className="call-countries"><dt>Countries mentioned</dt><dd><CallCountries countries={countries}/></dd></div>
  </dl>;
}

export function HedgeExplanation({hedge}: {hedge: ResearchBrief['hedge']}) {
  const {discovery, record} = hedge;
  const firstSource = record?.source.split(/;\s*(?=https?:\/\/)|\n/)[0].trim() || '';
  const url = /^https?:\/\//i.test(firstSource) ? websiteUrl(firstSource) : null;
  return <div><dt>Hedging evidence</dt><dd>
    {discovery && <span>{discovery} </span>}
    {record && <>{record.evidence}{' '}<small>{url
      ? <a href={url} target="_blank" rel="noopener noreferrer">Source · {record.date}</a>
      : <>{firstSource} · {record.date}</>}</small></>}
    {!record && !discovery && 'No evidence on file establishes whether this business hedges currency risk.'}
  </dd></div>;
}
