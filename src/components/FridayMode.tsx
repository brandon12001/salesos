import {NoAnswerEmailButton} from './OutlookDraft';
import type {OutlookDraft} from '../lib/outlookDraft';
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import type {State} from '../types';
import {core} from '../lib/core';
import {fridayCalls, fridayDate, type FridayCall} from '../lib/fridayCalls';
import {minuteKpi} from '../lib/callLogImport';
import {protectedTask, isDue} from '../lib/intelligence/evidence';
import {taskRestriction} from '../lib/intelligence/eligibility';
import {researchBrief} from '../lib/researchBrief';
import {CompanyDescription} from './CompanyDescription';
import {Icon} from './UI';

type Props={missedOffer?:ReactNode;state:State;sync?:ReactNode;onExit:()=>void;onCopy:(c:FridayCall)=>void;onLog:(c:FridayCall,action:string,emailPreview?:OutlookDraft)=>void};
export function FridayMode({missedOffer,state,sync,onExit,onCopy,onLog}:Props) {
  const [now,setNow]=useState(()=>new Date()), [smallOnly,setSmallOnly]=useState(false);
  const [skipped,setSkipped]=useState<string[]>([]);
  const day=fridayDate(now);
  useEffect(()=>{
    const refresh=()=>setNow(new Date()), clock=window.setInterval(refresh,15000);
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{window.clearInterval(clock);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
  },[]);
  useEffect(()=>{
    if (!day) {onExit();return}
    // London stays on the same UTC offset throughout any Friday.
    const lastHour=Date.parse(day+'T23:00:00Z');
    const midnight=new Date(lastHour);
    const end=fridayDate(midnight) ? lastHour+3600000 : lastHour;
    const timer=window.setTimeout(onExit,Math.max(0,end-Date.now()));
    return ()=>window.clearTimeout(timer);
  },[day,onExit]);
  const rows=useMemo(()=>fridayCalls(state,now),[state,now]);
  const options=rows.filter(c=>!smallOnly || c.small), ready=options.filter(c=>!skipped.includes(c.phone));
  const current=ready[0];
  const kpi=useMemo(()=>minuteKpi(state,now),[state,now]);
  const promises=useMemo(()=>state.tasks.filter(t=>protectedTask(t) && isDue(t,now) && core.isEligibleTask(state,t) && !taskRestriction(state,t,now)).length,[state,now]);
  const skip=()=>{if(current)setSkipped(old=>old.includes(current.phone)?old:[...old,current.phone])};
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if (!current || e.repeat || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('[role="dialog"]')) return;
      const el=e.target as HTMLElement;
      if (['INPUT','TEXTAREA','SELECT'].includes(el.tagName) || el.isContentEditable) return;
      switch (e.key.toLowerCase()) {
        case 'c': onCopy(current);break;
        case 'n': onLog(current,'no_answer');break;
        case 'g': onLog(current,'connected');break;
        case 's': skip();break;
        default: return;
      }
      e.preventDefault();
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  });
  if (!day) return null;
  const skippedCount=options.length-ready.length;
  return <section className="friday-mode" aria-label="Friday Mode">
    <header className="focus-toolbar"><h1>Friday Mode</h1><span className="toolbar-spacer"/>{sync}<button className="btn secondary small" onClick={onExit}>Back to Focus</button></header>
    <div className="friday-calls">
      {missedOffer}
      <div className="friday-progress"><div><strong>{kpi.remainingSeconds?Math.ceil(kpi.remainingSeconds/60)+' min to target':'100-minute target reached'}</strong><span>{kpi.totalMinutes.toFixed(1)} / 100 KPI minutes</span></div><progress aria-label="Friday KPI minutes" max={100} value={Math.min(100,kpi.totalMinutes)}/></div>
      {promises>0 && <button className="btn secondary small" onClick={onExit}>Return to {promises} due promised {promises===1?'action':'actions'}</button>}
      <div className="friday-filter"><strong aria-live="polite">{ready.length} {ready.length===1?'number':'numbers'} ready</strong><label><input type="checkbox" checked={smallOnly} onChange={e=>setSmallOnly(e.target.checked)}/> Small businesses only</label></div>
      {current ? <article className="focus-card friday-card" aria-label="Friday call">
        <p className="micro-label">{current.small || 'Other unanswered number'}{current.reserve && ' · Reserve'}</p>
        <h2>{current.lead.company}</h2><CompanyDescription lead={current.lead} headlineOnly/>
        <p className="friday-person"><strong>{current.contact.name}</strong>{current.contact.title && ' · '+current.contact.title}</p>
        <p className="friday-history">{current.pickupFree
          ? current.misses+' no '+(current.misses===1?'answer':'answers')+' · No pickup recorded'
          : current.last?'Previously dialled':'No recorded dial'}{current.last && ' · Last dial '+current.last.slice(8)+'/'+current.last.slice(5,7)}</p>
        <div className="focus-primary-action"><strong>{current.phone}</strong><button className="btn primary" onClick={()=>onCopy(current)}><Icon name="copy"/>Copy number <kbd>C</kbd></button></div>
        <p className="friday-question">{researchBrief(state,current.lead).question}</p>
        {current.reserve && <p className="hint">Logging this call activates the company from Reserve.</p>}
        <div className="button-row"><button className="btn secondary" onClick={()=>onLog(current,'no_answer')}>No answer <kbd>N</kbd></button><NoAnswerEmailButton state={state} task={current.task} now={now} friday={current} onClick={draft=>onLog(current,'no_answer_email',draft)}/><button className="btn secondary" onClick={()=>onLog(current,'connected')}>Log outcome <kbd>G</kbd></button><button className="btn quiet" onClick={skip}>Skip <kbd>S</kbd></button></div>
      </article> : <article className="focus-card friday-card"><h2>{skippedCount?'You’ve reached the end of this pass':'No eligible Friday calls right now'}</h2>
        {smallOnly && rows.some(r=>!r.small) && <button className="btn primary" onClick={()=>setSmallOnly(false)}>Include other unanswered numbers</button>}
        {skippedCount>0 && <button className="btn secondary" onClick={()=>setSkipped([])}>Show {skippedCount} skipped {skippedCount===1?'number':'numbers'} again</button>}
        {!skippedCount && <p className="hint">The list checks the next call date, recent dials and contact availability.</p>}
      </article>}
    </div>
  </section>;
}
