import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {State} from '../types';
import {buildOutlookDraft,outlookDraftHold,outlookLink,type DraftSource,type OutlookDraft,type Wording} from '../lib/outlookDraft';
import './OutlookDraft.css';

type Props={
  state:State; source:DraftSource; current:()=>State; copy:(value:string)=>void;
  onSave:(source:DraftSource,stamp:string,wording:Wording)=>void; onDismiss?:()=>void; onConfirm?:(callId:string,stamp:string,subject:string)=>void;
};
export function DraftOffer({state,source,current,copy,onSave,onDismiss,onConfirm}:Props){
  const id='callId' in source?source.callId:source.taskId;
  const {draft,hold}=useMemo(()=>{const now=new Date();return {draft:buildOutlookDraft(state,source,now),hold:outlookDraftHold(state,source,now)}},[state,id]);
  if(hold)return <section className="outlook-draft" aria-label="Outlook email on hold">
    <div className="outlook-draft-row"><div className="outlook-draft-person"><span className="micro-label">EMAIL ON HOLD</span><strong>{hold.name} · {hold.company}</strong></div>
      {onDismiss&&<button type="button" className="btn quiet small" onClick={onDismiss}>Dismiss</button>}
    </div><p>{hold.reason}</p>
  </section>;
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
  return <section ref={panel} className="outlook-draft" aria-label={missed?'Email after no answer':'Outlook email draft'}>
    <div className="outlook-draft-row">
      <div className="outlook-draft-person"><span className="micro-label">{missed?'NO ANSWER · EMAIL FOLLOW-UP':'EMAIL DRAFT'}</span>
        <strong>{draft.name} · {draft.company}</strong></div>
      {!draft.needsWording&&<a className="btn primary" href={href||undefined} aria-disabled={!href} onClick={e=>{if(!ready())e.preventDefault()}}>Open in Outlook</a>}
      {onDismiss&&<button type="button" className="btn quiet small" onClick={onDismiss}>Dismiss</button>}
    </div>
    <div className="outlook-draft-tools">
      <details><summary>{draft.needsWording?'Prepare from call notes':'Review or edit draft'}</summary>
        <div className="outlook-draft-fields">
          <small>To · {draft.to}</small>{draft.bcc&&<small>Bcc · {draft.bcc}</small>}
          <button className="btn secondary small" onClick={()=>{const fresh=buildOutlookDraft(current(),source,new Date());if(fresh?.stamp===draft.stamp)copy(fresh.brief)}}>Copy brief for ChatGPT</button>
          {draft.needsWording&&<small>Paste the subject and paragraphs here. SalesOS adds the greeting and sign-off.</small>}
          <label>Subject<input value={subject} maxLength={150} onChange={e=>setSubject(e.target.value)}/></label>
          <label>Message<textarea value={body} rows={7} maxLength={draft.needsWording?1250:1600} onChange={e=>setBody(e.target.value)}/></label>
          {draft.needsWording?<button className="btn primary small" disabled={!subject.trim()||!body.trim()} onClick={()=>onSave(source,draft.stamp,{subject,body})}>Save draft</button>:
            <button className="btn secondary small" onClick={()=>{if(ready())copy(body)}}>Copy message</button>}
        </div>
      </details>
      {!draft.needsWording&&missed&&onConfirm&&<button className="btn secondary small" onClick={()=>{if(ready())onConfirm(source.callId,draft.stamp,subject)}}>I sent it</button>}
    </div>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
