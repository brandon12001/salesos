import type {Activity, Lead, State, Task} from '../../types';
import {core} from '../core';
import {localDate} from '../intelligence/evidence';

// The public preview has its own fictional, in-memory workspace.
export function exampleWorkspace(now: Date): State {
  const s: State=core.newState();
  const today=localDate(now);
  function example(company: string, name: string, note: string, interest: boolean) {
    const l: Lead=core.createLead(s,{company,contact:name,email:'buyer@'+company.split(' ')[0].toLowerCase()+'.example',
      mobile:'07700900111',crmClearance:'cleared',crmCheckedAt:today,readiness:1});
    const first=s.tasks.find(t=>t.leadId===l.id)!;
    if (!note) return;
    first.status='completed';
    const a: Activity={id:core.uid(),type:'Call',leadId:l.id,contactId:l.primaryContactId,taskId:first.id,at:now.toISOString(),xp:0,outcome:'Meaningful conversation',notes:note};
    s.activities.push(a);
    if (interest) {
      l.readiness=3;l.readinessUpdatedAt=a.at;l.readinessEvidence='Buyer requested a commercial next step.';
      s.readinessHistory.push({id:core.uid(),leadId:l.id,at:a.at,from:1,to:3,evidence:l.readinessEvidence});
    }
    const task: Task={...first,id:core.uid(),status:'pending',type:'deal',origin:'progression',methodId:null,title:'Progress agreed buyer milestone',dueAt:today,description:''};
    s.tasks.push(task);
  }
  example('Copper Kestrel Instruments','Avery Lake','Can you price this now? Buy EUR 48,000 for value tomorrow.',true);
  example('Orchid Loom Trading','Rowan Finch','I promised a summary by email. The buyer asked for a callback next week.',true);
  example('Indigo Lantern Studio','Morgan Reed','The registration form is still unsigned.',true);
  example('Silver Heron Parts','Kit Vale','The buyer agreed to compare on the next trade.',true);
  example('Ochre Paper Works','Taylor Brook','',false);
  return s;
}
