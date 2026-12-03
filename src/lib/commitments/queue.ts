import type {Activity, Contact, Lead, State, Task} from '../../types';
import {core} from '../core';
import {channel, contactAllowed, leadRestriction, taskRestriction} from '../intelligence/eligibility';
import {compareContactRotations, localDate, protectedTask} from '../intelligence/evidence';
import {opportunityPlan, pendingOpportunityTasks} from '../opportunities';
import {classifyWork, opportunityEvidence} from '../workQueues';
import {evidenceTimeline} from './timeline';
import {observations, recipientFor, relatedPerson, phoneStopEvidence} from './evidence';
import {actions, normalized, type Evidence, type Filter, type Kind, type Observation, type Proposal, type Recipient, type Timing} from './model';
import {slot} from './timing';

type Item = {kind: Kind; person: Recipient; evidence: Evidence[]; window?: Timing; reminder?: Timing; routeTask?: Task; appointment?: Task; conflict?: string; issue?: string; author?: string; topic?: string};
const fxKinds: Kind[] = ['tradeWindow','price','issued','instructed','booked'];
const openingKinds: Kind[] = ['signature','signed','registered','opened'];
const terminal = (kind: Kind) => kind==='booked'||kind==='opened';
const keyOf = (r: Recipient) => r.id || normalized(r.name);
const same = (a: Recipient,b: Recipient) => keyOf(a)===keyOf(b);
const isMail = (kind: Kind) => kind==='email'||kind==='recap';
const source = (t: Task): Evidence => ({source:'Saved task',id:t.id,at:t.createdAt,words:t.description||t.title});
const distinct = (a: Evidence,b: Evidence) => a.id!==b.id||a.words!==b.words;
const actual = (a: Activity,now: Date) => Number.isFinite(Date.parse(a.at))&&Date.parse(a.at)<=+now;

function grouped<T extends {leadId: string | null}>(rows: T[]) {
  const result=new Map<string,T[]>();
  for (const row of rows) if (row.leadId) {
    const list=result.get(row.leadId);
    if (list) list.push(row); else result.set(row.leadId,[row]);
  }
  return result;
}

function identities(l: Lead,c: Contact) {
  const keys=[l.id+'/'+c.id];
  if (c.name.trim()) keys.push('name/'+normalized(l.company)+'/'+normalized(c.name));
  for (const m of c.methods) {
    if (m.kind==='mobile'&&m.value) keys.push('mobile/'+m.value.replace(/\D/g,'').replace(/^(?:0044|44|0)/,''));
    if (m.kind==='email'&&m.value&&!/^(?:info|sales|office|team|finance|accounts|contact|admin)@/i.test(m.value)) keys.push('email/'+normalized(m.value));
  }
  return keys;
}

function quoteDetails(evidence: Evidence[]): Proposal['quote'] {
  const text=evidence.map(e=>e.words).join(' ');
  const direction=text.match(/\b(?:buy(?:ing)?|sell(?:ing)?|pay(?:ing)?|receiv(?:e|ing))\s+(?:[£$€]?[\d,.]+\s+)?(?:GBP|USD|EUR|CAD|AUD|NZD|CHF|JPY)\b|\b(?:GBP|USD|EUR|CAD|AUD|NZD|CHF|JPY)\s*(?:to|into|→|\/)\s*(?:GBP|USD|EUR|CAD|AUD|NZD|CHF|JPY)\b/i)?.[0]||'';
  const amount=text.match(/(?:[£$€]\s*[\d,]+(?:\.\d+)?[km]?|\b(?:GBP|USD|EUR|CAD|AUD|NZD|CHF|JPY)\s*[\d,]+(?:\.\d+)?[km]?|\b[\d,]+(?:\.\d+)?[km]?\s*(?:GBP|USD|EUR|CAD|AUD|NZD|CHF|JPY))\b/i)?.[0]||'';
  const valueDate=text.match(/\b(?:value date|for value|settlement date|settling)\s*(?:is|of|on|:)?\s*(\d{4}-\d\d-\d\d|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2}\s+\w+(?:\s+20\d\d)?|today|tomorrow|spot)\b/i)?.[1]||'';
  return {direction,amount,valueDate};
}

function deriveLead(s: State,l: Lead,history: Activity[],tasks: Task[],now: Date,stops: Map<string,Evidence>) {
  const pending=pendingOpportunityTasks(tasks,now), current=pending[0], byId=new Map(tasks.map(t=>[t.id,t]));
  const work=classifyWork(s,l,now,history);
  const open=!!opportunityEvidence(s,l,now,work,history)&&l.stage!=='First Trade'&&!['Take Me Off the List','Disqualified','Closed Lost'].includes(l.status);
  const assessment=core.commercialAssessment(s,l);
  const assessedFit=core.commercialApproved(assessment);
  const coldFit=core.commercialAutoEligible(s,l)&&work.category!=='small_business'&&assessment.override!=='exclude'&&
    (assessment.classification!=='below'||assessment.override==='allow'&&!!assessment.overrideReason?.trim());
  const items: Item[]=[];
  const reminders=new Map<string,Timing>(), attempted=new Map<string,Evidence>(), changes=new Map<string,Observation>();
  let engaged=false;
  function drop(kinds: Kind[],person: Recipient,keepSource?: string) {
    for (let i=items.length-1;i>=0;i--) {
      const item=items[i];
      if (kinds.includes(item.kind)&&same(item.person,person)&&!item.evidence.some(e=>e.id===keepSource)) items.splice(i,1);
    }
  }
  function put(kind: Kind,o: Observation,extra: Partial<Item>={}) {
    // Separate promises with a different recipient, subject or independently agreed slot.
    const item=items.find(x=>x.kind===kind&&same(x.person,o.recipient)&&(!x.topic||!o.topic||x.topic===o.topic)&&
      !(kind==='callback'&&x.evidence.some(e=>e.id===o.evidence.id)&&x.window?.label&&o.window?.label&&
        (x.window.label!==o.window.label||x.window.time!==o.window.time)&&!o.replaces)&&
      !(isMail(kind)&&x.window?.start&&o.window?.start&&x.window.start!==o.window.start&&!o.replaces)&&
      !(kind==='meeting'&&x.window?.start&&o.window?.start&&x.window.start!==o.window.start));
    if (item) {
      if (item.evidence.every(e=>distinct(e,o.evidence))) item.evidence.push(o.evidence);
      if (o.window) item.window=o.window;
      item.topic ||= o.topic;
      Object.assign(item,extra);
      return item;
    }
    const created: Item={kind,person:o.recipient,evidence:[o.evidence],window:o.window,author:o.author,topic:o.topic,...extra};
    items.push(created);return created;
  }

  function apply(o: Observation) {
    const k=o.kind;
    if (k==='thread'&&/\b(?:referr?ed|finance (?:contact|person)|accountant|emailed (?:her|him|them))\b/i.test(o.evidence.words)) {
      const referrals=items.filter(i=>i.kind==='referral');
      if (referrals.length===1&&(!o.recipient.id||o.recipient.name===referrals[0].author)) o={...o,recipient:referrals[0].person};
    }
    const p=o.recipient,id=keyOf(p);
    if (k==='price') drop(['referral'],p);
    if (k==='stopCalls'||k==='cancelCall'||k==='emailInstead') {
      drop(['callback','retry','text'],p,k==='emailInstead'&&!o.replaces?o.evidence.id:undefined); changes.set(id,o);
      if (k==='emailInstead') put('email',o);
      return;
    }
    if (k==='reminder') {if (o.window) reminders.set(id,o.window);return}
    if (k==='received') {drop(['thread','buyerReview','buyerInfo'],p);return}
    if (k==='decline') {drop(['callback','retry','text'],p);changes.set(id,o);return}
    if (k==='referral') {
      const waiting=items.find(i=>i.kind==='tradeWindow'&&i.person.name===o.author);
      if (waiting) waiting.person=p;
    }
    if (k==='thread') {
      if (o.evidence.source==='Task'&&!items.some(i=>(isMail(i.kind)||i.kind==='referral'||i.kind==='thread')&&same(i.person,p))) return;
      const mail=items.filter(i=>isMail(i.kind)&&same(i.person,p));
      const matched=o.topic?mail.filter(i=>i.topic===o.topic||i.kind===o.topic):mail;
      if (matched.length>1) {
        for (const item of matched) {
          item.issue='A sent email was recorded. Check which request it fulfilled before sending anything.';
          item.evidence.push(o.evidence);
        }
        return;
      }
      if (matched.length===1) items.splice(items.indexOf(matched[0]),1);
      drop(['referral'],p);
      put('thread',o,{issue:'First email reported sent. Check the existing thread for a reply.'});
      return;
    }
    if (k==='buyerCall') {drop(['callback','retry'],p);changes.set(id,o)}
    if (k==='callback') {
      drop(['retry','text','buyerCall'],p);attempted.delete(id);changes.set(id,o);
      if (o.author==='You') {
        put(k,{...o,window:undefined},o.window?{reminder:o.window}:{});
        return;
      }
    }
    if (k==='email'||k==='recap') {
      drop(['text'],p);
      if (items.some(i=>i.kind==='thread'&&same(i.person,p)&&i.evidence.some(e=>e.at>=o.evidence.at))) return;
    }
    if (fxKinds.includes(k)||openingKinds.includes(k)) {
      const family=fxKinds.includes(k)?fxKinds:openingKinds;
      const previous=items.find(i=>family.includes(i.kind)&&same(i.person,p));
      // New explicitly requested pricing can start a new trade after a booking.
      if (previous && family.indexOf(k)<family.indexOf(previous.kind)&&!(previous.kind==='booked'&&k==='price')) return;
      if (previous&&k!==previous.kind) {
        const evidence=previous.kind==='booked'?[]:previous.evidence;
        drop(family,p);
        put(k,o,{evidence:[...evidence,o.evidence]});return;
      }
    }
    put(k,o);
  }

  for (const entry of evidenceTimeline(l,history,byId,now)) {
    if (entry.observation) {apply(entry.observation);continue}
    const a=entry.activity,linked=entry.task;
    const person=recipientFor(l,a.contactId===undefined?linked?.contactId:a.contactId);
    if (a.type==='Call'&&['Meaningful conversation','Callback requested','Meeting booked'].includes(a.outcome)) engaged=true;
    if (linked&&a.type==='Call'&&(protectedTask(linked)||linked.origin==='callback_retry')&&['call','callback'].includes(linked.type)) {
      const original: Task=core.callbackSource(s,linked)||linked;
      const outstanding=items.filter(i=>i.kind==='callback'&&same(i.person,person));
      const matching=outstanding.find(i=>i.window?.start===original.dueAt&&(!i.window.time||i.window.time===original.dueTime))||
        (outstanding.length===1?outstanding[0]:undefined);
      if (matching) items.splice(items.indexOf(matching),1);
      drop(['retry'],person);
      changes.delete(keyOf(person));
      attempted.set(keyOf(person),{source:'Call outcome',id:a.id,at:a.at,words:a.outcome+(a.notes?' · '+a.notes:'')});
    }

  }

  for (const review of items.filter(i=>i.kind==='buyerReview')) {
    const next=items.find(i=>i.kind==='callback'&&same(i.person,review.person));
    if (next) {
      next.evidence.push(...review.evidence);
      items.splice(items.indexOf(review),1);
    }
  }
  const plan=opportunityPlan(s,l.id);
  if (plan.updatedAt && Date.parse(plan.updatedAt)<=+now && plan.nextStep) {
    const e={source:'Seller’s saved plan',id:l.id,at:plan.updatedAt,words:plan.nextStep};
    const waiting=items.find(i=>i.kind==='signature'||i.kind==='tradeWindow');
    if (waiting&&/\b(?:email|e-mail)\b/i.test(plan.nextStep)) {
      const recipient=relatedPerson(l,plan.nextStep,waiting.person)||waiting.person;
      if (waiting.kind==='tradeWindow'&&!same(waiting.person,recipient)) {
        waiting.person=recipient;
        put('referral',{kind:'referral',recipient,evidence:e,author:'You'},{issue:'Verify the recipient’s business route before contacting them.'});
      } else if (waiting.kind==='signature') {
        put('email',{kind:'email',recipient,evidence:e,author:'You',topic:'signature'});
      }
    }
  }
  // A booked slot survives contradictory prose. Only a separate matching agreement
  // supports its precise buyer timing. Its calendar date remains visible otherwise.
  for (const t of pending.filter(protectedTask)) {
    const meeting=t.type==='meeting'||t.dedupeKey==='stage:'+l.id+':Meeting Booked';
    const kind: Kind=meeting?'meeting':t.type==='email'?'email':t.type==='callback'||t.type==='call'?'callback':'review';
    // A separately documented appointment may be the only surviving agreement.
    // Its title, generated deadline and an unrelated conversation are insufficient.
    if (kind==='callback'&&t.contactId&&t.description&&
        /\b(?:asked|requested|confirmed|agreed)\b/i.test(t.description)) {
      const change=changes.get(keyOf(recipientFor(l,t.contactId)));
      if (!change||Date.parse(change.evidence.editedAt||change.evidence.at)<Date.parse(t.createdAt)) {
        const note: Activity={id:t.id,leadId:l.id,contactId:t.contactId,type:'Call',outcome:'',at:t.createdAt,notes:t.description,xp:0};
        const parsed=observations(l,note);
        const agreement=parsed.find(o=>o.kind==='callback'&&o.window?.start===t.dueAt);
        if (agreement&&!parsed.some(o=>['stopCalls','cancelCall','buyerCall','emailInstead'].includes(o.kind))) {
          agreement.evidence={...agreement.evidence,source:'Saved appointment note'};
          put('callback',agreement);
        }
      }
    }
    const candidates=items.filter(i=>i.kind===kind||(kind==='email'&&i.kind==='recap'));
    const unbound=candidates.filter(i=>!t.contactId||i.person.id===t.contactId);
    const matching=unbound.find(i=>!i.appointment&&i.window?.start===t.dueAt) || (unbound.length===1&&!unbound[0].appointment?unbound[0]:undefined);
    const person=t.contactId?recipientFor(l,t.contactId):matching?.person||{id:null,name:'Contact unconfirmed'};
    const saved=source(t);
    if (matching) {
      matching.appointment=t;
      if (matching.window?.start&&(t.dueAt<matching.window.start||(matching.window.end&&t.dueAt>matching.window.end)||
        matching.window.start===matching.window.end&&matching.window.time&&t.dueTime&&matching.window.time!==t.dueTime))
        matching.conflict='The saved appointment '+[t.dueAt,t.dueTime].filter(Boolean).join(' ')+' falls outside the recorded window “'+matching.window.label+'”.';
      if (meeting && !matching.window) matching.window=slot(t.dueAt,t.dueTime);
      continue;
    }
    const newer=changes.get(keyOf(person));
    const other=items.find(i=>same(i.person,person)&&['signature','buyerCall','thread','email','buyerReview'].includes(i.kind));
    const conflict=newer||other;
    const item: Item={kind,person,evidence:[saved],appointment:t,author:'Recorded by you'};
    if (conflict || (kind==='callback'&&attempted.has(keyOf(person)))) {
      const words=newer?.evidence || other?.evidence[0] || attempted.get(keyOf(person))!;
      item.conflict='Saved '+t.type+' on '+[t.dueAt,t.dueTime].filter(Boolean).join(' ')+' needs reconciliation with “'+words.words+'”.';
      item.evidence.push(words);item.kind='appointmentReview';
    } else if (!meeting) item.issue='Only the saved appointment documents this schedule. Confirm the buyer’s wording.';
    items.push(item);
  }
  for (const t of pending.filter(t=>t.origin==='callback_retry'||(t.type==='call'&&core.callbackSource(s,t)))) {
    const person=recipientFor(l,t.contactId), previous=attempted.get(keyOf(person));
    if (previous && !items.some(i=>same(i.person,person)&&i.kind!=='review')&&!changes.has(keyOf(person)))
      put('retry',{kind:'retry',recipient:person,evidence:previous,author:'You'},{reminder:slot(t.dueAt,t.dueTime),issue:'The earlier promise was attempted. This is a seller-owned retry.'});
  }
  if (!items.length && !engaged && coldFit && l.stage==='Prospecting' && !open) {
    const calls=pending.filter(t=>t.type==='call'&&!protectedTask(t)).sort(compareContactRotations);
    const cold=calls.find(t=>!taskRestriction(s,t,now,true,false))||calls[0];
    if (cold) {
      const route=channel(s,l,'call',cold.contactId,cold.methodId);
      if (route) {
        const person=recipientFor(l,route.contact.id);
        const kind=history.some(a=>a.type==='Call'&&a.contactId===person.id)?'coldRetry':'cold';
        put(kind,{kind,recipient:person,evidence:source(cold),author:'You'},{routeTask:cold,reminder:slot(cold.dueAt,cold.dueTime)});
      }
    }
  }
  if (!items.length && (open||changes.size||reminders.size)) {
    const person=recipientFor(l,current?.contactId);
    const change=[...changes.values()].at(-1);
    if (change||current||plan.nextStep) {
      const e=change?.evidence|| (current?source(current):{source:'Seller’s saved plan',id:l.id,at:plan.updatedAt,words:plan.nextStep});
      put('review',{kind:'review',recipient:change?.recipient||person,evidence:e,author:'You'},{issue:'Confirm what is outstanding before any outreach.'});
    }
  }

  return items.map((i,index): Proposal=>{
    const spec=actions[i.kind],contact=l.contacts.find(c=>c.id===i.person.id);
    const review=i.reminder||reminders.get(keyOf(i.person)) || (i.appointment?slot(i.appointment.dueAt,i.appointment.dueTime):undefined) ||
      (current&&['opportunity','manual','nurture'].includes(current.origin)&&!protectedTask(current)?slot(current.dueAt,current.dueTime):undefined);
    const row: Proposal={...spec,kind:i.kind,key:JSON.stringify([l.id,i.kind,keyOf(i.person),i.topic||'',i.appointment?.id||index]),leadId:l.id,company:l.company,opportunity:open,
      best:open||!!assessedFit||work.category==='gold'||work.category==='qualified',madeBy:i.author || (['issued','booked','registered','opened'].includes(i.kind)?'Lumon':i.person.name),
      recipient:spec.owner==='Buyer'?'Lumon':i.person.name,contact:i.person,buyerWindow:i.window,review,appointment:i.appointment,current,
      evidence:i.evidence,issue:i.issue,conflict:i.conflict,status:'Due',rank:0};
    if (i.kind==='appointmentReview'&&i.appointment?.type==='email') row.filter='Requested emails';
    if (i.kind==='appointmentReview'&&i.appointment?.type==='meeting') row.filter='Meetings';
    if (i.kind==='buyerCall') row.issue='Check whether the buyer returned the call before considering another dial.';
    if (i.kind==='callback'&&i.author==='You'&&!i.window) row.title='Make the promised callback';
    if (i.kind==='email'&&i.topic==='signature') row.title='Check signature timing by email';
    if (i.kind==='email'&&i.topic==='comparison') row.title='Send the requested comparison by email';
    if (i.kind==='buyerReview'&&items.some(x=>isMail(x.kind)&&same(i.person,x.person))) row.issue='The buyer’s review follows delivery of the email.';
    if (['price','issued','instructed','booked'].includes(i.kind)) row.quote=quoteDetails(i.evidence);
    if (isMail(i.kind)) {
      const acronym=l.company.match(/(?:\||\()\s*([A-Z]{2,6})\b/)?.[1];
      const call=history.find(a=>a.type==='Call'&&i.evidence.some(e=>e.id===a.id));
      const reported=call?.notes.match(/\b(?:at|from) ([A-Z]{2,6})\b/)?.[1];
      if (acronym&&reported&&acronym!==reported) row.issue='Verify the company name in the call note before checking delivery.';
    }
    const restriction=leadRestriction(s,l,now,i.appointment) || (i.routeTask?taskRestriction(s,i.routeTask,now,true,false):'');
    const phone=row.channel==='Phone'&&row.owner!=='Buyer';
    const identityStop=contact&&identities(l,contact).map(key=>stops.get(key)).find(Boolean);
    if (identityStop&&i.kind==='customerCheck') row.issue='The reported customer relationship needs internal verification. Marketing calls to this person are blocked.';
    if (phone&&identityStop) {
      row.restriction='This contact asked for marketing calls to stop.';
      if (row.evidence.every(e=>distinct(e,identityStop))) row.evidence=[...row.evidence,identityStop];
    } else if (restriction) row.restriction=restriction;
    else if (row.owner!=='Buyer'&&['Phone','Email'].includes(row.channel) && (!contact||!contactAllowed(s,l,contact)||!channel(s,l,phone?'call':'email',contact.id))) row.restriction='Verify a permitted route to this recipient.';
    const bounds=s.intelligence?.timing[l.id];
    if (!row.restriction&&row.owner!=='Buyer'&&['Phone','Email'].includes(row.channel)&&bounds&&((bounds.notBefore&&localDate(now)<bounds.notBefore)||(bounds.notAfter&&localDate(now)>bounds.notAfter))) row.restriction='Outside the recorded contact window.';
    rank(row,now);
    return row;
  });
}

function rank(r: Proposal,now: Date) {
  const today=localDate(now),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  const later=(w?: Timing)=>!!w?.start&&(w.start>today||(w.start===today&&!!w.time&&w.time>clock));
  const schedule=(r.appointment && slot(r.appointment.dueAt,r.appointment.dueTime)) ||
    (r.buyerWindow?.start ? r.buyerWindow : r.review);
  if (r.restriction&&r.owner!=='Buyer') {r.status='Blocked';r.rank=10}
  else if (r.conflict) {r.status='Review';r.rank=2}
  else if (terminal(r.kind)) {r.status='Recorded';r.rank=11}
  else if (r.owner==='Buyer') {r.status=r.review&&!later(r.review)?'Review due':'Waiting';r.rank=r.status==='Review due'?4:8}
  else if (r.kind==='price'||r.kind==='instructed') r.rank=0;
  else if (later(schedule)) {r.status='Upcoming';r.rank=7}
  else if (r.kind==='meeting'||r.appointment) r.rank=0;
  else if (isMail(r.kind)&&!r.issue?.startsWith('A sent email was recorded')||r.kind==='callback') r.rank=1;
  else if (r.issue?.startsWith('A sent email was recorded')) {r.status='Review';r.rank=3}
  else if (r.kind==='thread'&&!r.review) {r.status='Review';r.rank=5}
  else if (r.filter==='Cold prospecting') r.rank=6;
  else r.rank=3;
}

export function commitmentQueue(state: State, now: Date): Proposal[] {
  const events=grouped(state.activities.filter(a=>actual(a,now)).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)));
  const tasks=grouped(state.tasks),stops=new Map<string,Evidence>();
  for (const l of state.leads) {
    for (const c of l.contacts) {
      const words=c.notes&&phoneStopEvidence(c.notes);
      const pref=words?{at:'',source:'Contact preference',id:c.id,words}:undefined;
      if (pref) for (const key of identities(l,c)) stops.set(key,pref);
    }
    for (const a of events.get(l.id)||[]) {
      if (!['Call','Email','Buyer Readiness'].includes(a.type)) continue;
      const words=phoneStopEvidence([a.notes,a.followUpNotes].filter(Boolean).join('\n'));
      if (!words) continue;
      const id=a.contactId===undefined?tasks.get(l.id)?.find(t=>t.id===a.taskId)?.contactId:a.contactId;
      const c=l.contacts.find(c=>c.id===id);
      if (c) for (const key of identities(l,c)) stops.set(key,{at:a.at,source:'Contact preference',id:a.id,words});
    }
  }
  return state.leads.flatMap(l=>deriveLead(state,l,events.get(l.id)||[],tasks.get(l.id)||[],now,stops))
    .sort((a,b)=>a.rank-b.rank||(a.buyerWindow?.start||a.review?.start||'9999').localeCompare(b.buyerWindow?.start||b.review?.start||'9999')||a.company.localeCompare(b.company)||a.key.localeCompare(b.key));
}

export function filterCommitments(rows: Proposal[],filter: Filter,best: boolean) {
  return rows.filter(r=>(filter==='All actions'||r.filter===filter)&&(!best||r.best||r.kind==='meeting'||
    (['Due','Review due','Review'].includes(r.status)&&(!!r.appointment||isMail(r.kind)||r.status==='Review due'&&r.owner==='Buyer'||['callback','price','instructed'].includes(r.kind)))));
}
