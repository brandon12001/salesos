import {useState} from 'react';
import type {Lead,State} from '../types';
import {callPreparation} from '../lib/callPreparation';
import {descriptionStamp} from '../lib/companyEnrichment';
import {industryForLead,industryLabel} from '../lib/industryFocus';
import {countrySections,findingLines,recordedCountries} from '../lib/countryEvidence';
import {websiteUrl} from '../lib/companyResearch';
import {CountryResearchList} from './CountryResearchList';
import {CompanyDescription} from './CompanyDescription';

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

// Plain-English company identity shown in Focus and company details.
// Currency pairs are expressly hypotheses unless a confirmed currency is recorded.
export function CompanyIdentity({state,lead,onSave,showQuestion=true}:{showQuestion?:boolean;state:State;lead:Lead;onSave:(id:string,value:string,expected:string)=>string|void}){
 const prep=callPreparation(state,lead);
 const research=countrySections(lead.internationalActivityEvidence||'');
 const countries=recordedCountries(lead.countriesMentioned);
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(lead.businessDescription||''),[error,setError]=useState('');
 const [expected,setExpected]=useState('');
 const start=()=>{setDraft(lead.businessDescription||'');setExpected(descriptionStamp(lead));setError('');setEditing(true)};
 const save=()=>{const result=onSave(lead.id,draft,expected);if(result){setError(result);return}setEditing(false);setError('')};
 return <section className="company-identity" aria-label="Company business summary">
  <div className="company-identity-intro">
  <div className="section-between company-identity-title"><span className="micro-label">WHAT THIS COMPANY DOES</span><button type="button" className="btn quiet small" onClick={start} disabled={editing}>Edit description</button></div>
  {editing?<div className="company-identity-editor"><label className="field">Plain-English company description<textarea rows={3} maxLength={500} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={'Technology recruitment agency\nPlaces contract engineers across Europe.'}/></label><p className="hint">Put the company type on the first line. Add products, customers and markets on the next line.</p>{error&&<p className="form-error" role="alert">{error}</p>}<div className="button-row"><button className="btn primary small" onClick={save} disabled={draft.trim().length<8}>Save description</button><button className="btn quiet small" onClick={()=>{setEditing(false);setError('')}}>Cancel</button></div></div>:
  <CompanyDescription lead={lead}/>}
  </div>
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
  {prep?<><p className="company-identity-fx"><strong>FX clue:</strong> {prep.fxClue||'No specific FX clue recorded — qualify it on the call.'}</p>{showQuestion&&<p className="company-identity-fx"><strong>Call-preparation question:</strong> {prep.question}</p>}</>:lead.researchRationale&&<p className="company-identity-fx"><strong>FX research:</strong> {lead.researchRationale}</p>}
  {(prep||lead.researchReviewFlag||lead.descriptionVerification||research.context)&&<details className="company-identity-evidence"><summary>{lead.researchReviewFlag?'Research review recommended':'Research evidence and verification'}</summary>{prep&&<><p><strong>Original scoring research:</strong> {lead.researchRationale||'Not recorded'}</p>{lead.callObjective&&<p><strong>Original research question:</strong> {lead.callObjective}</p>}{lead.researchHypothesis&&<p><strong>Original hypothesis:</strong> {lead.researchHypothesis}</p>}{prep.hypothesis&&<p><strong>Call-preparation hypothesis (unverified):</strong> {prep.hypothesis}</p>}{prep.internationalEvidence&&<p><strong>Call-preparation international evidence:</strong> {prep.internationalEvidence}</p>}</>}{lead.descriptionVerification&&<p><strong>Description verification:</strong> {lead.descriptionVerification}</p>}{research.context&&<p><strong>International evidence:</strong> {research.context}</p>}{lead.researchReviewFlag&&<p><strong>Review note:</strong> {lead.researchReviewFlag}</p>}</details>}
 </section>;
}
