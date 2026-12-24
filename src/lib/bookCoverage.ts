import type {Activity, State, Task} from '../types';
import {ukCallDate} from './callLogImport';
import {industryForLead, industryOptions} from './industryFocus';
import {MIN_SAMPLE} from './intelligence/analytics';
import {DAY, validDate} from './intelligence/evidence';

export type LeadCoverage = {
  call:boolean; email:boolean; linkedin:boolean; attempts:number; lastAt:string;
  conversation:boolean; positive:boolean; meeting:boolean; firstTrade:boolean;
};
// "attempts" counts individual events. All other counts are distinct company IDs.
type Counts = {
  companies:number; attempts:number; conversations:number; positive:number;
  meetings:number; firstTrades:number;
};
export type CoverageWeek = Counts & {
  start:string; end:string; byLead:Map<string,LeadCoverage>;
  calls:number; emails:number; linkedin:number;
};
export type SectorCoverage = Counts & {industry:string; lowSample:boolean};
export type BookCoverage = {
  today:string; current:CoverageWeek; previous:CoverageWeek;
  sectorStart:string; sectors:SectorCoverage[]; minimumSample:number;
};

const callCodes = new Map([
  ['No answer','no_answer'], ['Gatekeeper','gatekeeper'],
  ['Answered — No Conversation','answered_no_conversation'],
  ['Meaningful conversation','connected'], ['Positive response — interested','positive_response'],
  ['Callback requested','callback'], ['Meeting booked','meeting_booked'],
  ['Wrong person / not responsible','wrong_person'], ['Contact left company','left_company'],
  ['Negative nurture','negative_nurture'], ['Disqualified','disqualified'],
  ['Closed lost','closed_lost'], ['Take Me Off the List','optout']
]);
const validCalls = new Set(callCodes.values());
// Mirror core.logCall's connected and readinessOutcome checks separately.
// A real rejection is a conversation but cannot substantiate a readiness gain.
const readinessCalls = new Set(['connected','positive_response','callback','meeting_booked']);
const conversations = new Set([...readinessCalls,'negative_nurture','closed_lost','disqualified']);
const sentEmails = new Set(['Email sent (manually confirmed)','Email sent (mail merge manually confirmed)','Email sent']);
export type Touch = {channel:'call'|'email'|'linkedin'; code?:string};

export function touch(a:Activity,t:Task|undefined):Touch|null {
  if (a.taskId && (!t || t.leadId!==a.leadId || t.status!=='completed')) return null;
  if (a.type==='Call') {
    if (t && t.type!=='call' && t.type!=='callback') return null;
    // Original call logs can lack a task or a machine code. Only an explicit
    // recorded outcome is evidence. Never infer a dial from minutes or notes.
    const text=a.outcome?.trim(), label=callCodes.get(text) || text, code=a.callOutcome?.trim() || label;
    // When both fields exist they must identify the same event. Never turn
    // an inconsistent saved label into a meeting or a successful conversation.
    if (!validCalls.has(code) || (label && label!==code)) return null;
    return {channel:'call',code};
  }
  if (a.type!=='Task' || !t) return null;
  if (t.type==='email' && sentEmails.has(a.outcome)) return {channel:'email'};
  if ((t.type==='linkedin_connect' || t.type==='linkedin_message') &&
      a.outcome==='Completed (manually confirmed)') return {channel:'linkedin'};
  return null;
}

const counts = ():Counts => ({companies:0,attempts:0,conversations:0,positive:0,meetings:0,firstTrades:0});
function add(c:Counts,row:LeadCoverage) {
  c.companies++;
  c.attempts+=row.attempts;
  c.conversations+=Number(row.conversation);
  c.positive+=Number(row.positive);
  c.meetings+=Number(row.meeting);
  c.firstTrades+=Number(row.firstTrade);
}
// Arithmetic on civil dates only. A London week over a clock change need not be 168 hours.
function shift(day:string,days:number) {
  return new Date(Date.parse(day+'T00:00:00Z')+days*DAY).toISOString().slice(0,10);
}
function period(start:string,end:string) {
  const byLead=new Map<string,LeadCoverage>(), first=new Map<string,number>(), readinessCallAt=new Map<string,number>();
  function record(id:string,at:number,touch:Touch) {
    const row=byLead.get(id) || {call:false,email:false,linkedin:false,attempts:0,lastAt:'',
      conversation:false,positive:false,meeting:false,firstTrade:false};
    first.set(id,Math.min(at,first.get(id)??Infinity));
    row[touch.channel]=true;
    row.attempts++;
    if (!row.lastAt || at>Date.parse(row.lastAt)) row.lastAt=new Date(at).toISOString();
    if (touch.code && conversations.has(touch.code)) {
      row.conversation=true;
      if (readinessCalls.has(touch.code)) readinessCallAt.set(id,Math.min(at,readinessCallAt.get(id)??Infinity));
      if (touch.code==='meeting_booked') row.meeting=true;
      if (touch.code==='positive_response' || touch.code==='meeting_booked') row.positive=true;
    }
    byLead.set(id,row);
  }
  function evidence(id:string,at:number,kind:'meeting'|'firstTrade'|'interest'|'readiness',observed?:string) {
    const row=byLead.get(id), since=first.get(id);
    if (!row || since===undefined || at<since) return;
    if (observed && observed<ukCallDate(new Date(since))) return;
    if (kind==='readiness' && (readinessCallAt.get(id)??Infinity)>at) return;
    if (kind==='firstTrade') row.firstTrade=true;
    else {
      if (kind==='meeting') row.meeting=true;
      row.positive=true;
    }
  }
  function week():CoverageWeek {
    const result={...counts(),start,end,byLead,calls:0,emails:0,linkedin:0};
    for (const row of byLead.values()) {
      add(result,row);
      result.calls+=Number(row.call);
      result.emails+=Number(row.email);
      result.linkedin+=Number(row.linkedin);
    }
    return result;
  }
  return {byLead,record,evidence,week};
}

// Descriptive cohorts, not attribution. Only companies with a logged attempt in
// the window form the denominator. Outcomes can overlap and new prospects have
// less observation time. Do not infer progress from today's status or stage.
export function bookCoverage(s:State,now:Date):BookCoverage {
  const today=ukCallDate(now), weekday=new Date(today+'T12:00:00Z').getUTCDay();
  const monday=shift(today,-((weekday+6)%7)), previousStart=shift(monday,-7);
  const sectorStart=shift(today,-27), earliest=Date.parse(sectorStart+'T00:00:00Z')-DAY;
  const current=period(monday,shift(monday,6)), previous=period(previousStart,shift(monday,-1));
  const rolling=period(sectorStart,today);
  const periods=(day:string)=>day>=monday?[current,rolling]:day>=previousStart?[previous,rolling]:[rolling];
  const leads=new Map(s.leads.map(l=>[l.id,l])), tasks=new Map(s.tasks.map(t=>[t.id,t]));
  const seen=new Set<string>(), completed=new Set<string>();
  const bookings:{id:string;at:number;day:string}[]=[];
  const firstTrades=new Map<string,number>();
  const inRange=(at:number)=>at>=earliest && at<=+now;
  for (const a of s.activities) {
    const id=a.leadId;
    if (!id || !leads.has(id) || !a.id || seen.has(a.id) ||
        (a.type!=='Pipeline' && a.type!=='Call' && a.type!=='Task')) continue;
    const at=Date.parse(a.at);
    // Returning to First Trade after a stage correction is not a second acquisition.
    if (a.type==='Pipeline' && a.newStage==='First Trade' && a.oldStage!=='First Trade' && at<=+now) {
      firstTrades.set(id,Math.min(firstTrades.get(id)??Infinity,at));
      seen.add(a.id);
      continue;
    }
    if (!inRange(at)) continue;
    if (a.type==='Pipeline') {
      if (a.newStage==='Meeting Booked' && (!a.oldStage || ['Prospecting','Discovery Complete'].includes(a.oldStage)))
        bookings.push({id,at,day:ukCallDate(new Date(at))});
      seen.add(a.id);
      continue;
    }
    if (a.taskId && completed.has(a.taskId)) continue;
    const event=touch(a,a.taskId?tasks.get(a.taskId):undefined);
    if (!event) continue;
    const day=ukCallDate(new Date(at));
    if (day<sectorStart) continue;
    seen.add(a.id);
    if (a.taskId) completed.add(a.taskId);
    for (const p of periods(day)) p.record(id,at,event);
  }

  // History arrays need not be chronological. Process evidence after establishing
  // the first qualifying attempt in each period, including same-call bookings.
  for (const m of bookings) for (const p of periods(m.day)) p.evidence(m.id,m.at,'meeting');
  for (const [id,at] of firstTrades) {
    if (inRange(at)) for (const p of periods(ukCallDate(new Date(at)))) p.evidence(id,at,'firstTrade');
  }
  for (const h of s.readinessHistory) {
    const at=Date.parse(h.at);
    if (!inRange(at) || typeof h.evidence!=='string' || !h.evidence.trim() ||
        !Number.isInteger(h.to) || h.to<3 || h.to>8 || h.to<=(h.from??0)) continue;
    for (const p of periods(ukCallDate(new Date(at)))) p.evidence(h.leadId,at,'readiness');
  }
  // Both explicit responses and interested calls save the actual observation
  // date here. Their duplicate audit log uses entry time, which can be later.
  type Event={leadId:string;category:string;attested:boolean;at:string;observedAt:string;evidence:string;contactId:string};
  const queue=s.meta.workQueues as {version?:number;events?:Event[]}|undefined;
  if (queue?.version===1 && Array.isArray(queue.events)) for (const e of queue.events) {
    if (e?.category!=='opportunity' || e.attested!==true || !e.contactId ||
        !leads.get(e.leadId)?.contacts.some(c=>c.id===e.contactId) ||
        typeof e.evidence!=='string' || !e.evidence.trim() || !validDate(e.observedAt)) continue;
    const at=Date.parse(e.at);
    if (!inRange(at) || e.observedAt<sectorStart || e.observedAt>ukCallDate(new Date(at))) continue;
    for (const p of periods(e.observedAt)) p.evidence(e.leadId,at,'interest',e.observedAt);
  }

  const labels=new Map(industryOptions(s).map(o=>[o.id,o.label]));
  const grouped=new Map<string,SectorCoverage>();
  for (const [id,row] of rolling.byLead) {
    const industry=labels.get(industryForLead(s,leads.get(id)!)) || 'Unclassified';
    const sector=grouped.get(industry) || {...counts(),industry,lowSample:true};
    add(sector,row);
    sector.lowSample=sector.companies<MIN_SAMPLE;
    grouped.set(industry,sector);
  }
  const sectors=[...grouped.values()].sort((a,b)=>b.companies-a.companies || a.industry.localeCompare(b.industry));
  return {today,current:current.week(),previous:previous.week(),sectorStart,sectors,minimumSample:MIN_SAMPLE};
}
