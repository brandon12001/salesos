import {useId,useState,type ReactNode} from 'react';
import {opportunityBranch,opportunityScheduleLabel,opportunityStatus,type OpportunityRow} from '../lib/opportunities';
import {validDate} from '../lib/intelligence/evidence';
import type {Lead,Task} from '../types';
import {Icon} from './UI';
import './OpportunityMap.css';

type Branch=ReturnType<typeof opportunityBranch>;
const branches:Record<Branch,{icon:string;tone:string}>={
  'Next actions':{icon:'list',tone:'action'},
  'Promised callbacks':{icon:'phone',tone:'callback'},
  'Booked meetings':{icon:'clock',tone:'meeting'},
  'Needs a next action':{icon:'alert',tone:'unscheduled'},
  'Closed':{icon:'check',tone:'closed'},
};
const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'});

function Schedule({task}:{task:Task}){
  const label=opportunityScheduleLabel(task);
  return <span className="op-map-date">
    <span>{label}</span>
    {validDate(task.dueAt)
      ? <time dateTime={task.dueAt+(task.dueTime?'T'+task.dueTime:'')}>{dateFormat.format(new Date(task.dueAt+'T12:00:00'))}{task.dueTime?' · '+task.dueTime:''}</time>
      : <span>Date not recorded</span>}
  </span>;
}

type CardProps={
  row:OpportunityRow;
  taskTitle:(lead:Lead,task:Task)=>string;
  renderDetails:(row:OpportunityRow)=>ReactNode;
};
function OpportunityMapCard({row,taskTitle,renderDetails}:CardProps){
  const [expanded,setExpanded]=useState(false);
  const detailsId=useId();
  const {lead,next,otherCommitments,plan,closed,attention,gaps}=row;
  const status=opportunityStatus(row);
  const nextLabel=next&&opportunityScheduleLabel(next);
  let step=plan.nextStep.trim();
  const showPlanLabel=step&&nextLabel==='SalesOS task'&&step!==next.title;
  if(!step&&nextLabel==='Promised callback')step=next.description?.trim()||'';
  if(next&&(!step||step===next.title||(next.origin==='stage'&&step===next.description)))step=taskTitle(lead,next);
  if(step===nextLabel)step=row.contact?.name||'';
  const overdue=attention.some(a=>a.kind==='overdue');
  const needsAttention=next&&status==='Open opportunity'&&(attention.length>0||gaps.length>0);

  return <article className="op-map-card" aria-label={'Opportunity · '+lead.company}>
    <button type="button" className="op-map-summary" aria-expanded={expanded} aria-controls={detailsId} onClick={()=>setExpanded(!expanded)}>
      <span className="op-map-company">{lead.company}</span>
      {closed?<span className="op-map-step">{status}</span>:<>
        {step&&<span className="op-map-step">{showPlanLabel?'Plan · ':''}{step}</span>}
        {status!=='Open opportunity'&&<span className="op-map-flag">{status}</span>}
        {(overdue||needsAttention)&&<span className="op-map-flag">{overdue?'Overdue work':'Needs attention'}</span>}
        {next?<Schedule task={next}/>:<span className="op-map-date">No action scheduled</span>}
        {otherCommitments[0]&&<Schedule task={otherCommitments[0]}/>}
        {otherCommitments.length>1&&<span className="op-map-more">+{otherCommitments.length-1} more {otherCommitments.length===2?'commitment':'commitments'}</span>}
      </>}
    </button>
    <div className="op-map-detail stack" id={detailsId} hidden={!expanded}>{expanded&&renderDetails(row)}</div>
  </article>;
}

export function OpportunityMap({rows,rootLabel,attentionFirst,taskTitle,renderDetails}:Omit<CardProps,'row'>&{
  rows:OpportunityRow[];rootLabel:string;attentionFirst:boolean;
}){
  const groups=new Map<Branch,OpportunityRow[]>();
  for(const row of rows){
    const branch=opportunityBranch(row);
    const items=groups.get(branch);
    if(items)items.push(row);
    else groups.set(branch,[row]);
  }
  // The attention filter already sorts its input with overdue promises first.
  const order=attentionFirst?[...groups.keys()]:(Object.keys(branches) as Branch[]).filter(branch=>groups.has(branch));
  return <section className="op-map" aria-label="Opportunity map">
    <div className="op-map-root">{rootLabel}<span>{rows.length}</span></div>
    <div className="op-map-branches">
      {order.map(branch=><section className={'op-map-branch op-map-'+branches[branch].tone} key={branch} aria-label={branch}>
        <h2 className="op-map-heading"><Icon name={branches[branch].icon} size={16}/>{branch}<span>{groups.get(branch)!.length}</span></h2>
        <ul className="op-map-cards">
          {groups.get(branch)!.map(row=><li key={row.lead.id}><OpportunityMapCard row={row} taskTitle={taskTitle} renderDetails={renderDetails}/></li>)}
        </ul>
      </section>)}
    </div>
  </section>;
}
