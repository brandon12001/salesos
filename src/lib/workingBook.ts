import type {State} from '../types';
import type {emailModeData} from './emailMode';
import type {EmailBatch, emailMergeData} from './emailMerge';
import {companyIdentity} from './seniorRoles';

type Pack = ReturnType<typeof emailModeData>;
type Merge = ReturnType<typeof emailMergeData>;
type Archive = {archived?:Record<string, unknown>};

// Only the Graveyard owns archive membership. Never infer it from a status,
// missing activity, missing email, or the number of contacts in a company.
function scope(full:State) {
 const archived=(full.meta.salesforceBook as Archive|undefined)?.archived;
 if(!archived)return null;
 const leads=full.leads.filter(l=>Object.hasOwn(archived,l.id));
 if(!leads.length)return null;
 const ids=new Set(leads.map(l=>l.id));
 const names=new Set(leads.map(l=>companyIdentity(l.company)).filter(Boolean));
 const registrations=new Set(leads.map(l=>l.companyNumber?.trim().toUpperCase()).filter(Boolean));
 const hidden=(item:unknown)=>!!item&&typeof item==='object'&&'leadId' in item&&typeof item.leadId==='string'&&ids.has(item.leadId);
 // An unopened draft has no lead ID yet. Match it exactly as Email Mode does.
 const hiddenDraft=(r:Pack['rows'][number])=>r.opened?hidden(r.opened):names.has(companyIdentity(r.matchName||r.company));
 const pack=full.meta.emailMode as Pack|undefined;
 const merge=full.meta.emailMerge as Merge|undefined;
 return {ids,names,registrations,hidden,hiddenDraft,
  pack:pack?.version===1&&Array.isArray(pack.rows)?pack:undefined,
  merge:merge?.version===1&&Array.isArray(merge.batches)&&merge.batches.every(b=>Array.isArray(b?.rows))?merge:undefined};
}

/**
 * A read projection, never a replacement workspace. Clone it before editing.
 * Keep the global suppression ledger, import receipts and account settings
 * available, so hiding a prospect cannot clear an opt-out or reset deduping.
 */
export function workingBook(full:State):State {
 const s=scope(full);
 if(!s)return full;
 const visible=(item:unknown)=>!s.hidden(item);
 const meta={...full.meta};
 if(s.pack)meta.emailMode={...s.pack,rows:s.pack.rows.filter(r=>!s.hiddenDraft(r))};
 if(s.merge)meta.emailMerge={...s.merge,batches:s.merge.batches.flatMap(batch=>{
  const rows=batch.rows.filter(visible);
  return !rows.length&&batch.rows.length?[]:[{...batch,rows}];
 })};
 return {...full,meta,
  leads:full.leads.filter(l=>!s.ids.has(l.id)),
  tasks:full.tasks.filter(visible),
  activities:full.activities.filter(visible),
  readinessHistory:full.readinessHistory.filter(visible),
  milestoneHistory:full.milestoneHistory.filter(visible)
 };
}

// Put archived rows back into their original slots, preserving the ordering of
// live edits and newly appended records. Never mutate either input.
function rejoin<T>(original:T[], edited:T[], hidden:(row:T)=>boolean):T[] {
 if(edited.some(hidden))throw Error('This record is in the Graveyard. Refresh before editing it.');
 let index=0;
 const result:T[]=[];
 for(const row of original){
  if(hidden(row))result.push(row);
  else if(index<edited.length)result.push(edited[index++]);
 }
 return result.concat(edited.slice(index));
}

/** Reassemble a canonical workspace after a change to a cloned workingBook.
 * Imports, archive/restore actions and backups must use the full workspace. */
export function restoreHidden(full:State,changedView:State):State {
 const s=scope(full);
 if(!s)return changedView;
 const known=new Set(full.leads.map(l=>l.id));
 if(changedView.leads.some(l=>!known.has(l.id)&&(
   s.names.has(companyIdentity(l.company))||s.registrations.has(l.companyNumber?.trim().toUpperCase())
 )))throw Error('This company may already be in the Graveyard. Check it before adding a duplicate.');
 const meta:State['meta']={...changedView.meta,salesforceBook:full.meta.salesforceBook};
 if(s.pack){
  const pack=changedView.meta.emailMode as Pack;
  meta.emailMode={...pack,rows:rejoin(s.pack.rows,pack.rows,s.hiddenDraft)};
 }
 if(s.merge){
  const merge=changedView.meta.emailMerge as Merge;
  const byId=new Map(s.merge.batches.map(b=>[b.id,b]));
  const hiddenBatch=(b:EmailBatch)=>b.rows.length>0&&b.rows.every(s.hidden);
  const batches=merge.batches.map(b=>{
   const old=byId.get(b.id);
   if(!old?.rows.some(s.hidden))return b;
   const rows=rejoin(old.rows,b.rows,s.hidden);
   // A visible subset being confirmed does not confirm its hidden recipients.
   if(old.rows.some(r=>s.hidden(r)&&r.status==='pending'))
    return {...b,rows,closedAt:old.closedAt,exportedAt:old.exportedAt};
   return {...b,rows};
  });
  meta.emailMerge={...merge,batches:rejoin(s.merge.batches,batches,hiddenBatch)};
 }
 return {...changedView,meta,
  leads:rejoin(full.leads,changedView.leads,l=>s.ids.has(l.id)),
  tasks:rejoin(full.tasks,changedView.tasks,s.hidden),
  activities:rejoin(full.activities,changedView.activities,s.hidden),
  readinessHistory:rejoin(full.readinessHistory,changedView.readinessHistory,s.hidden),
  milestoneHistory:rejoin(full.milestoneHistory,changedView.milestoneHistory,s.hidden)
 };
}
