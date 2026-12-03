import type {Activity, Lead, Task} from '../../types';
import {observations} from './evidence';
import {normalized, type Observation} from './model';

type Entry = {at:number; activity:Activity; task?:Task; observation?:Observation};
const fingerprint=(o: Observation)=>JSON.stringify([o.kind,o.recipient.id||normalized(o.recipient.name),normalized(o.evidence.words).replace(/[.!?;]+$/,'')]);

// Keep the date of the conversation for "next week". Use the edit timestamp for
// precedence only when that particular statement was introduced by the edit.
export function evidenceTimeline(l: Lead,history: Activity[],tasks: Map<string,Task>,now: Date) {
  const entries: Entry[]=[],seen=new Set<string>();
  for (const a of history) {
    if (seen.has(a.id)) continue;
    seen.add(a.id);
    const task=a.taskId?tasks.get(a.taskId):undefined;
    let attributed=a;
    if (!a.contactId&&['Buyer Readiness','Opportunity'].includes(a.type)) {
      const companions=history.filter(h=>h.type==='Call'&&h.contactId&&
        (Math.abs(Date.parse(a.at)-Date.parse(h.at))<1000||(a.notes?.length>=15&&h.notes?.includes(a.notes))));
      const ids=new Set(companions.map(h=>h.contactId));
      if (ids.size===1) attributed={...a,contactId:companions[0].contactId};
    }
    entries.push({at:Date.parse(a.at),activity:attributed,task});
    const edits=(a.editHistory||[]).filter(e=>e.before&&e.after&&Number.isFinite(Date.parse(e.at))).slice().sort((x,y)=>Date.parse(x.at)-Date.parse(y.at));
    const versions=[{at:a.at,activity:edits.length?{...attributed,...edits[0].before}:attributed},
      ...edits.filter(e=>Date.parse(e.at)<=+now).map(edit=>({at:edit.at,activity:{...attributed,...edit.after}}))];
    let last=new Map<string,Entry>();
    for (const version of versions) {
      const active=new Map<string,Entry>();
      for (const observation of observations(l,version.activity,task)) {
        const key=fingerprint(observation);
        const first=last.get(key);
        if (!first&&version.at!==a.at) observation.evidence={...observation.evidence,editedAt:version.at};
        active.set(key,first||{at:Date.parse(version.at),activity:attributed,task,observation});
      }
      last=active;
    }
    entries.push(...last.values());
  }
  const mirrored=new Set<string>();
  return entries.sort((a,b)=>a.at-b.at).filter(e=>{
    const o=e.observation;
    if (!o) return true;
    const key=fingerprint(o);
    if (e.activity.type!=='Call'&&(mirrored.has(key)||(!o.recipient.id&&history.some(h=>h.type==='Call'&&h.notes?.includes(o.evidence.words))))) return false;
    mirrored.add(key);return true;
  });
}
