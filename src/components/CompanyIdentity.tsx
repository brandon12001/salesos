import {useState, type ReactNode} from 'react';
import type {Lead,State} from '../types';
import {callPreparation, type CallPreparation} from '../lib/callPreparation';
import {researchBrief, type ResearchBrief} from '../lib/researchBrief';
import {descriptionStamp} from '../lib/companyEnrichment';
import {industryForLead,industryLabel} from '../lib/industryFocus';
import {countrySections,findingLines,recordedCountries} from '../lib/countryEvidence';
import {websiteUrl} from '../lib/companyResearch';
import {CountryResearchList} from './CountryResearchList';
import {CompanyDescription} from './CompanyDescription';
import {companyDescriptionParts} from '../lib/companyDescription';
import {CallSignals, HedgeExplanation} from './CallSignals';

function CountryEvidence({findings,sources}:{findings:string[];sources:string}){
 if(!findings.length)return null;
 const entries=findings.map(block=>findingLines(block,sources));
 const relationship=entries.length===1&&entries[0].find(line=>line.startsWith('Relationship: '))?.slice(14);
 return <details className="company-identity-evidence"><summary>Country evidence{relationship?' · '+relationship:''}</summary>
  {entries.map((lines,i)=><div key={findings[i]} className="country-finding">{lines.map((line,j)=>{
    const split=line.indexOf(': ');if(split<0)return <p key={j}><strong>{line}</strong></p>;
    const label=line.slice(0,split),value=line.slice(split+2);
    const href=label==='Source'&&/^https?:\/\//i.test(value)?websiteUrl(value):null;
    return <p key={j}><strong>{label}:</strong> {href?<a href={href} target="_blank" rel="noopener noreferrer">{new URL(href).hostname}</a>:value}</p>;
   })}</div>)}
 </details>;
}

function ResearchReview({lead, prep, brief, context, background}: {
 lead: Lead; prep: CallPreparation | null; brief: ResearchBrief; context: string; background?: ReactNode;
}) {
 const [notesOpen, setNotesOpen] = useState(false);
 const notes = [
  ['Scoring notes', lead.researchRationale],
  ['Original question', lead.callObjective],
  ['Research hypothesis', lead.researchHypothesis],
  ['Prepared FX clue', prep?.fxClue],
  ['Prepared question', prep?.question],
  ['Possible FX need', prep?.hypothesis],
  ['Call-preparation evidence', prep?.internationalEvidence],
  ['International evidence', context],
  ['Verification', lead.descriptionVerification],
  ['Review note', lead.researchReviewFlag],
 ] as const;
 const seen = new Set<string>();
 const uniqueNotes = notes.filter(([, value]) => {
  const text = value?.trim().replace(/\s+/g, ' ');
  if (!text || seen.has(text)) return false;
  seen.add(text);
  return true;
 });
 const sources = [...new Set([prep?.sources, lead.researchSources, lead.descriptionSources]
  .flatMap(value => value?.split(/\n|;\s*(?=https?:\/\/)/i) || []).map(value => value.trim()).filter(Boolean))];
 if (!background && !uniqueNotes.length && !sources.length && !brief.hedge.discovery && !brief.hedge.record) return null;
 return <details className="company-identity-evidence research-review">
  <summary>Research in brief{lead.researchReviewFlag && ' · review flagged'}</summary>
  <dl className="research-brief-facts">
   {background && <div className="company-identity-fx"><dt>FX takeaway</dt><dd>{brief.takeaway}</dd></div>}
   <HedgeExplanation hedge={brief.hedge}/>
   {brief.evidence && <div><dt>Supporting detail</dt><dd>{brief.evidence}</dd></div>}
   <div><dt>Annual FX</dt><dd>{brief.annualFx}</dd></div>
   {brief.check && brief.check !== brief.evidence && <div><dt>To check</dt><dd>{brief.check}</dd></div>}
  </dl>
  {background}
  {(uniqueNotes.length > 0 || sources.length > 0) && <details className="research-notes" onToggle={event => setNotesOpen(event.currentTarget.open)}><summary>Full notes and sources</summary>
   {notesOpen && uniqueNotes.map(([label, value]) => <p key={label}><strong>{label}</strong><br/>{value}</p>)}
   {notesOpen && sources.map(value => {
    const href = /^https?:\/\//i.test(value) ? websiteUrl(value) : null;
    return <p key={value}>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{value}</a> : value}</p>;
   })}
  </details>}
 </details>;
}

// Plain-English company identity shown in Focus and company details.
// Currency pairs are expressly hypotheses unless a confirmed currency is recorded.
export function CompanyIdentity({state,lead,onSave,showQuestion=true,compact=true,progress,brief=researchBrief(state,lead)}:{showQuestion?:boolean;compact?:boolean;progress?:string;brief?:ResearchBrief;state:State;lead:Lead;onSave:(id:string,value:string,expected:string)=>string|void}){
 const prep=callPreparation(state,lead);
 const research=countrySections(lead.internationalActivityEvidence||'');
 const countries=recordedCountries(lead.countriesMentioned);
 const {details}=companyDescriptionParts(lead.businessDescription,lead.standardisedIndustry);
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(lead.businessDescription||''),[error,setError]=useState('');
 const [expected,setExpected]=useState('');
 const start=()=>{setDraft(lead.businessDescription||'');setExpected(descriptionStamp(lead));setError('');setEditing(true)};
 const save=()=>{const result=onSave(lead.id,draft,expected);if(result){setError(result);return}setEditing(false);setError('')};
 const background = <>
  {compact && details && <p className="company-identity-detail">{details}</p>}
  <div className="company-identity-chips">
   <span><strong>Industry:</strong> {industryLabel(state,industryForLead(state,lead))}</span>
   {lead.standardisedIndustry&&<span><strong>Research category:</strong> {lead.standardisedIndustry}</span>}
   <span className="country-research-entry"><span><strong>Countries mentioned:</strong> {countries||'No countries mentioned'}</span>
    {!countries&&<CountryResearchList state={state} inline/>}
   </span>
   {lead.currenciesConfirmed&&<span><strong>Currencies confirmed:</strong> {lead.currenciesConfirmed}</span>}
   {lead.potentialCurrencyPairs&&<span><strong>Potential pairs (unverified):</strong> {lead.potentialCurrencyPairs}</span>}
  </div>
  <CountryEvidence findings={research.findings} sources={lead.descriptionSources||''}/>
  {progress && <p><strong>What counts as progress</strong><br/>{progress}</p>}
 </>;
 return <section className="company-identity" aria-label="Company business summary">
  <div className="company-identity-intro">
  <div className="section-between company-identity-title"><span className="micro-label">WHAT THIS COMPANY DOES</span><button type="button" className="btn quiet small" onClick={start} disabled={editing}>Edit description</button></div>
  {editing?<div className="company-identity-editor"><label className="field">Plain-English company description<textarea rows={3} maxLength={500} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={'Technology recruitment agency\nPlaces contract engineers across Europe.'}/></label><p className="hint">Put the company type on the first line. Add products, customers and markets on the next line.</p>{error&&<p className="form-error" role="alert">{error}</p>}<div className="button-row"><button className="btn primary small" onClick={save} disabled={draft.trim().length<8}>Save description</button><button className="btn quiet small" onClick={()=>{setEditing(false);setError('')}}>Cancel</button></div></div>:
  <CompanyDescription lead={lead} headlineOnly={compact}/>}
  </div>
  {compact ? <CallSignals brief={brief}/> : background}
  {!compact && (prep || lead.researchRationale || research.context || lead.currenciesConfirmed) &&
   <p className="company-identity-fx"><strong>FX takeaway</strong> {brief.takeaway}</p>}
  {showQuestion && (prep || lead.callObjective) &&
   <p className="company-identity-fx"><strong>Ask</strong> {brief.question}</p>}
  <ResearchReview lead={lead} prep={prep} brief={brief} context={research.context} background={compact ? background : undefined}/>
 </section>;
}
