import type {BestReserveCall} from '../lib/bestReserve';
import {researchBrief} from '../lib/researchBrief';
import type {State} from '../types';
import {Badge,Icon} from './UI';
import {CompanyIdentity} from './CompanyIdentity';

export function BestReserveCallCard({call,reason,state,onSaveDescription,onStart}:{call:BestReserveCall;reason:string;state:State;onSaveDescription:(id:string,value:string,expected:string)=>string|void;onStart:()=>void}){
 const {lead,contact,phone}=call;
 const brief=researchBrief(state,lead);
 return <article className="focus-card" aria-label="Ready first call">
  <div className="focus-heading">
   <div><h1>Call {lead.company}</h1><div className="focus-who">{contact.name}{contact.title&&<> · {contact.title}</>}</div></div>
   <Badge tone="blue">Ready in Reserve</Badge>
  </div>
  <p className="best-lead-reason">{reason}{lead.opportunityScore!=null&&' · Research score '+lead.opportunityScore+'/100'}</p>
  <CompanyIdentity key={lead.id} state={state} lead={lead} onSave={onSaveDescription} brief={brief} compact showQuestion={false}/>
  <p><strong>Ask on the call</strong><br/>{brief.question}</p>
  <div className="focus-primary-action">
   <div><span className="micro-label">CONTACT NUMBER</span><strong>{phone}</strong></div>
   <button className="btn primary" onClick={onStart}><Icon name="copy"/>Start call &amp; copy number</button>
  </div>
  <p className="hint">Starting moves this company into Focus. Log the outcome after your call.</p>
 </article>;
}
