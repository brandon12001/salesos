import type {Lead} from '../types';
import type {CallContext,ConversationSummary,ConversationView} from '../lib/conversationHistory';
import {Badge} from './UI';
const dateFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',year:'numeric'});
const date=(at:string)=>dateFormat.format(new Date(at));
export function ConversationIndicator({summary,compact=false}:{summary:ConversationSummary;compact?:boolean}){
 return <div className={'conversation-indicator'+(compact?' compact':'')} title={summary.title} aria-label="Conversation history"><Badge tone={summary.kind==='spoken'?'green':['other_contact','unattributed'].includes(summary.kind)?'blue':['brief','other_person'].includes(summary.kind)?'amber':'muted'}>{summary.label}</Badge>{!compact&&<small>{summary.detail}{summary.at?' · '+date(summary.at):''}</small>}</div>;
}
function Notes({entry}:{entry:CallContext}){
 const text=entry.notes.trim(),follow=entry.followUpNotes.trim();
 return <>{text?<p className="previous-call-notes">{text.length>240?text.slice(0,240)+'…':text}</p>:<p className="hint">No notes were saved for this call.</p>}{follow&&<p className="previous-call-notes"><strong>Follow-up notes: </strong>{follow.length>240?follow.slice(0,240)+'…':follow}</p>}{(text.length>240||follow.length>240)&&<details><summary>Read full call notes</summary>{text&&<p className="previous-call-notes">{text}</p>}{follow&&<p className="previous-call-notes">Follow-up notes: {follow}</p>}</details>}</>;
}
export function PreviousCallContext({view,lead,onHistory}:{view:ConversationView;lead:Lead;onHistory:()=>void}){
 const last=view.lastCall,conversation=view.lastConversation;
 if(!last&&!conversation)return null;
 const who=(e:CallContext)=>lead.contacts.find(c=>c.id===e.contactId)?.name||'Contact not recorded';
 return <section className="previous-call-context" aria-label="Previous call context">{last&&<><div className="previous-call-line"><strong>{view.companyScope?'Last company call':'Last call'} · {date(last.at)}</strong><span>{last.outcome}</span></div><small>{who(last)}</small><Notes entry={last}/></>}{conversation&&conversation.id!==last?.id&&<div className="previous-conversation"><div className="previous-call-line"><strong>{conversation.legacy?'Recorded conversation':'Last conversation'} · {date(conversation.at)}</strong><span>{who(conversation)}</span></div>{conversation.legacy?<p className="hint">Detailed call log and notes are unavailable for this recorded conversation date.</p>:<Notes entry={conversation}/>}</div>}<button className="text-toggle" onClick={onHistory}>Open call history</button></section>;
}
