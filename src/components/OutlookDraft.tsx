import {useOutreach} from './Outreach';
import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {FridayCall} from '../lib/fridayCalls';
import type {State,Task} from '../types';
import {buildOutlookDraft,callEmailPreview,outlookLink,type DraftSource,type OutlookDraft,type Wording} from '../lib/outlookDraft';
import './OutlookDraft.css';

type CallEmailProps={state:State;task:Task;now:Date;friday?:FridayCall;disabled?:boolean;onClick:(draft:OutlookDraft)=>void};
export function NoAnswerEmailButton({state,task,now,friday,disabled,onClick}:CallEmailProps){
  const draft=useMemo(()=>callEmailPreview(state,task,now,friday),[state,task,now,friday]);
  const {policy}=useOutreach();
  const held=draft&&task.leadId&&policy.route(task.leadId,draft.contactId,'email');
  return <button className="btn secondary" disabled={disabled||!draft||!!held}
    title={held||(draft?'Record no answer and open the draft in Outlook for review':'Requires an eligible email draft and configured BCC')}
    onClick={event=>{if(event.detail<=1&&draft)onClick(draft)}}>Log no answer + open email</button>;
}

type Props={
  state:State; source:DraftSource; current:()=>State; copy:(value:string)=>void;
  onSave:(source:DraftSource,stamp:string,wording:Wording)=>void; onDismiss?:()=>void; onConfirm?:(callId:string,stamp:string,subject:string)=>void;
};
export function DraftOffer({state,source,current,copy,onSave,onDismiss,onConfirm}:Props){
  const id='callId' in source?source.callId:source.taskId;
  const friday='taskId' in source ? source.friday : undefined;
  const draft=useMemo(()=>buildOutlookDraft(state,source,new Date()),[state,id,friday]);
  const {policy}=useOutreach();
  const task='taskId' in source?source.friday?.task||state.tasks.find(t=>t.id===id):undefined;
  const leadId=task?.leadId||('callId' in source&&state.activities.find(a=>a.id===id)?.leadId);
  if(draft&&(!leadId||policy.route(leadId,draft.contactId,'email',task)))return null;
  return draft?<DraftCard key={draft.stamp} draft={draft} source={source} current={current} copy={copy} onSave={onSave} onDismiss={onDismiss} onConfirm={onConfirm}/>:null;
}
function DraftCard({draft,source,current,copy,onSave,onDismiss,onConfirm}:Omit<Props,'state'>&{draft:OutlookDraft}){
  const [subject,setSubject]=useState(draft.subject),[body,setBody]=useState(draft.body),[error,setError]=useState('');
  const missed='callId' in source, href=outlookLink({...draft,subject,body});
  const panel=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{if(missed)panel.current?.scrollIntoView({block:'nearest',inline:'nearest'})},[missed,draft.stamp]);
  function ready(){
    const fresh=buildOutlookDraft(current(),source,new Date());
    if(fresh?.stamp===draft.stamp&&href){setError('');return true}
    setError('Review the recipient, subject and message before opening this draft.');return false;
  }
  return <section ref={panel} className="outlook-draft" aria-label={missed?'Email after no answer':draft.context==='call_preview'?'Prepared call email':'Outlook email draft'}>
    <div className="outlook-draft-row">
      <div className="outlook-draft-person"><span className="micro-label">{missed?'NO ANSWER · EMAIL FOLLOW-UP':draft.context==='call_preview'?'PREPARED EMAIL':'EMAIL DRAFT'}</span>
        <strong>{draft.name} · {draft.company}</strong></div>
      {!draft.needsWording&&<a className="btn primary" href={href||undefined} aria-disabled={!href} onClick={e=>{if(!ready())e.preventDefault()}}>Open in Outlook</a>}
      {onDismiss&&<button type="button" className="btn quiet small" onClick={onDismiss}>Dismiss</button>}
    </div>
    <div className="outlook-draft-tools">
      <details><summary>{draft.needsWording?'Prepare from call notes':'Review or edit draft'}</summary>
        <div className="outlook-draft-fields">
          <small>To · {draft.to}</small>{draft.bcc&&<small>Bcc · {draft.bcc}</small>}
          <small>Opens your default mail app. Use Outlook with your work account and saved signature.</small>
          <button className="btn secondary small" onClick={()=>{const fresh=buildOutlookDraft(current(),source,new Date());if(fresh?.stamp===draft.stamp)copy(fresh.brief)}}>Copy brief for ChatGPT</button>
          {draft.needsWording&&<small>Paste the subject and paragraphs here. SalesOS adds the greeting and sign-off.</small>}
          <label>Subject<input value={subject} maxLength={150} onChange={e=>setSubject(e.target.value)}/></label>
          <label>Message<textarea value={body} rows={7} maxLength={draft.needsWording?1250:1600} onChange={e=>setBody(e.target.value)}/></label>
          {draft.needsWording?<button className="btn primary small" disabled={!subject.trim()||!body.trim()} onClick={()=>onSave(source,draft.stamp,{subject,body})}>Save draft</button>:
            <button className="btn secondary small" onClick={()=>{if(ready())copy(body)}}>Copy message</button>}
          {!!(draft.sources?.length||draft.researchNote)&&<details><summary>Research behind this email</summary>
            {draft.researchNote&&<p>{draft.researchNote}</p>}
            {!!draft.sources?.length&&<ul>{draft.sources.map((item,i)=><li key={item.url+':'+i}><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>{typeof item.fact==='string'&&item.fact&&<small> · {item.fact}</small>}</li>)}</ul>}
          </details>}
        </div>
      </details>
      {!draft.needsWording&&missed&&onConfirm&&<button className="btn secondary small" onClick={()=>{if(ready())onConfirm(source.callId,draft.stamp,subject)}}>I sent it</button>}
    </div>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
