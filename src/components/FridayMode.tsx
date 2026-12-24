import {useOutreach} from './Outreach';
import {useEffect, useMemo, useState} from 'react';
import type {State} from '../types';
import {core} from '../lib/core';
import {fridayCalls, fridayDate, type FridayCall} from '../lib/fridayCalls';
import {protectedTask, isDue} from '../lib/intelligence/evidence';
import {taskRestriction} from '../lib/intelligence/eligibility';

export type FridayOptions = {onExit:()=>void; onCopy:(call:FridayCall)=>void};

// Friday supplies the queue to Focus. Browsing and skipping stay in this session
// because some calls have no saved task until their first actual outcome.
export function useFridaySession(state:State, now:Date, options?:FridayOptions) {
  const [smallOnly,setSmallOnly]=useState(false);
  const [skipped,setSkipped]=useState<string[]>([]);
  const [selectedPhone,setSelectedPhone]=useState('');
  const onExit=options?.onExit;
  const day=onExit && fridayDate(now);
  useEffect(()=>{
    if (!onExit) return;
    if (!day) {onExit();return}
    // London stays on the same UTC offset throughout any Friday.
    const lastHour=Date.parse(day+'T23:00:00Z');
    const end=fridayDate(new Date(lastHour)) ? lastHour+3600000 : lastHour;
    const timer=window.setTimeout(onExit,Math.max(0,end-Date.now()));
    return ()=>window.clearTimeout(timer);
  },[day,onExit]);

  const {policy}=useOutreach();
  const rows=useMemo(()=>day ? fridayCalls(state,now).filter(r=>!policy.task(r.task)) : [],[state,now,day,policy]);
  const promises=useMemo(()=>day ? state.tasks.filter(t=>protectedTask(t) && isDue(t,now)
    && core.isEligibleTask(state,t) && !policy.task(t) && !taskRestriction(state,t,now)).length : 0,[state,now,day,policy]);
  if (!options) return null;
  const matches=smallOnly ? rows.filter(row=>row.small) : rows;
  const ready=matches.filter(row=>!skipped.includes(row.phone));
  const index=Math.max(0,ready.findIndex(row=>row.phone===selectedPhone));
  const current=ready[index];
  const skippedCount=matches.length-ready.length;
  function changeScope(onlySmall:boolean) {
    setSmallOnly(onlySmall);
    setSelectedPhone('');
  }
  return {
    current, promises, smallOnly, changeScope, count:ready.length,
    previous:index>0 ? ()=>setSelectedPhone(ready[index-1].phone) : undefined,
    next:index+1<ready.length ? ()=>setSelectedPhone(ready[index+1].phone) : undefined,
    first:()=>setSelectedPhone(''),
    skip:()=>{
      if (!current) return;
      setSkipped(old=>old.includes(current.phone) ? old : [...old,current.phone]);
      setSelectedPhone('');
    },
    copy:()=>{if (current) options.onCopy(current)},
    exit:options.onExit,
    empty:!current && <article className="focus-card">
      <h2>{skippedCount?'You’ve reached the end of this pass':'No eligible Friday calls right now'}</h2>
      {smallOnly && rows.some(r=>!r.small) && <button className="btn primary" onClick={()=>changeScope(false)}>Include other unanswered numbers</button>}
      {skippedCount>0 && <button className="btn secondary" onClick={()=>setSkipped([])}>Show {skippedCount} skipped {skippedCount===1?'number':'numbers'} again</button>}
      {!skippedCount && <p className="hint">The list checks the next call date, recent dials and contact availability.</p>}
    </article>
  };
}

export function FridayReason({call}:{call:FridayCall}) {
  const history=call.pickupFree ? call.misses+' unanswered '+(call.misses===1?'call':'calls')+' · 0 pickups'
    : call.last ? 'Previously dialled' : 'No recorded dial';
  return <>{call.small && call.small+' · '}{history}</>;
}
