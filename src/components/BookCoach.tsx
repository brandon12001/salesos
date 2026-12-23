import {useState} from 'react';
import type {Lead,State} from '../types';
import {bookCoach,coachCheck} from '../lib/bookCoach';
import type {Review} from '../lib/salesManager';
import {NoteReview} from './NoteReview';
import './BookCoach.css';

function Handover({text}:{text:string}){
 const [result,setResult]=useState<'idle'|'copied'|'manual'>('idle');
 async function copy(){
  try{await navigator.clipboard.writeText(text);setResult('copied')}
  catch{setResult('manual')}
 }
 return <div className="bc-copy">
  <button type="button" className="btn secondary small" onClick={copy}>Copy internal handover</button>
  <small role="status">{result==='copied'?'Copied for this record':result==='manual'?'Select and copy the text below.':''}</small>
  {result==='manual'&&<textarea rows={5} readOnly value={text} aria-label="Internal handover" onFocus={e=>e.currentTarget.select()}/>}
 </div>;
}

export function BookCoach({state,lead,review,now}:{state:State;lead:Lead;review?:Review;now:Date}){
 const coach=bookCoach(state,lead,review,now);
 return <section className="book-coach" aria-label="Sales coach">
  <span className="bc-label">{coach.internal?'Coach · Internal check':'Coach · Next eligible conversation'}</span>
  {coach.warning&&<strong className="bc-warning">{coach.warning}</strong>}
  <strong className="bc-question">{coach.question}</strong>
  <p>{coach.objective}</p>
  <small>{coach.context}</small>
  {coach.schedule!=='No pending task'&&<small>{coach.schedule}</small>}
  {coach.note&&<details key={lead.id+coach.note.at}>
   <summary>Saved note · {coach.note.at}</summary>
   <p className="bc-note">{coach.note.text}</p>
   <NoteReview text={coach.note.text} showHint={false} coachCheck={coachCheck}/>
  </details>}
  <Handover key={lead.id+coach.handover} text={coach.handover}/>
 </section>;
}
