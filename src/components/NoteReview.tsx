import {useEffect,useRef,useState} from 'react';
import {buyerSignal,type BuyerSignal} from '../lib/buyerSignals';
import {localAIStatus,reviewLocalNote,type LocalNoteReview} from '../lib/localNoteAI';
import {guidance,safeguards} from '../lib/salesManager';

type CoachCheck=(kind:BuyerSignal['kind'])=>string;
export function NoteReview({text,showHint=true,coachCheck}:{text:string;showHint?:boolean;coachCheck?:CoachCheck}){
 const [available,setAvailable]=useState(false);
 useEffect(()=>{
  let active=true;
  void localAIStatus().then(status=>{if(active)setAvailable(status==='available')});
  return ()=>{active=false};
 },[]);
 const note=text.trim();
 if(!note)return null;
 return <NoteResult key={note} note={note} available={available&&note.length<=4000} showHint={showHint} coachCheck={coachCheck}/>;
}

function NoteResult({note,available,showHint,coachCheck}:{note:string;available:boolean;showHint:boolean;coachCheck?:CoachCheck}){
 const rule=buyerSignal(note);
 const request=useRef<AbortController|null>(null);
 const [model,setModel]=useState<LocalNoteReview|null>();
 const [busy,setBusy]=useState(false);
 useEffect(()=>()=>request.current?.abort(),[]);
 async function analyse(){
  if(request.current)return;
  const controller=new AbortController();
  request.current=controller;
  setBusy(true);
  const result=await reviewLocalNote(note,controller.signal);
  if(!controller.signal.aborted){
   setModel(result);
   setBusy(false);
   request.current=null;
  }
 }
 // A model can point out another passage, never clear a known caution or fill a field.
 const caution=rule&&safeguards.includes(rule.kind);
 const different=!!(model&&caution&&model.kind!==rule.kind);
 const primary:BuyerSignal|null=different?rule:model||(showHint?rule:null);
 if(!showHint&&!available)return null;
 return <div className="sm-check">
  {primary&&<div className="sm-extract" role="status">
   <strong>{model&&!different?'On-device AI':'Note check'} · {guidance[primary.kind][0]}</strong>
   <p>{guidance[primary.kind][1]}</p>
   <q>{primary.quote}</q>
   {different&&model&&<p>On-device AI · {guidance[model.kind][0]}. <q>{model.quote}</q> Check both before proceeding.</p>}
   {model&&!different&&coachCheck&&<p>Coach · Verify internally · {coachCheck(model.kind)}</p>}
   {model&&!different&&(model.amount||model.timing)&&<p>In your note · {[model.amount,model.timing].filter(Boolean).join(' · ')}</p>}
  </div>}
  {available&&model===undefined&&<button type="button" className="btn secondary small" onClick={analyse} disabled={busy}>{busy?'Checking on device…':'Review note with on-device AI'}</button>}
  {model===null&&<small role="status">No reliable AI result. Review the original note.</small>}
  {showHint&&!primary&&!busy&&<small>No clear signal found. Check the wording before saving.</small>}
 </div>;
}
