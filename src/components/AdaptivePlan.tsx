import type {Task} from '../types';
import type {AdaptivePlan} from '../lib/adaptivePlan';
import './AdaptivePlan.css';

export function AdaptiveHint({plan,task,leadId}:{plan:AdaptivePlan;task?:Task|null;leadId?:string}){
  const id=task?.leadId||leadId;
  const rank=id&&plan.byLead.get(id);
  const pick=task&&plan.choice(task);
  if(!rank||rank.score===0||(task&&!pick))return null;
  const heading=pick?.why||rank.why;
  const reasons=[...new Set([...(pick?.details||[]),...rank.details])].filter(text=>text!==heading);
  return <details className="adaptive-hint" key={(task?.id||id)+'|'+heading}>
    <summary>{task?'Why this task':'Company priority'} · {heading}</summary>
    {reasons.length>0&&<div>{reasons.join(' · ')}</div>}
    <div>{task?'Within the current queue, recent attempts lower the priority of repeating that channel. Only eligible work already due can move.':
      'Within each tier, recorded discussions, FX evidence and recent source checks help order companies. Older evidence carries less weight.'}</div>
    {(!task||task.type==='call')&&<div>{plan.timing.detail}</div>}
  </details>;
}
