import type {Lead, State} from '../types';
import {commercialSuitability} from './commercialSuitability';
import {conversationIndex} from './conversationHistory';

export const SIC_SEARCH_SOURCE = 'ChatGPT Work · SIC code search';
type SourceData = {version: 1; byLeadId: Record<string, string>};

function sourceData(s: State): SourceData | undefined {
  const data = s.meta.leadSources as SourceData | undefined;
  return data?.version === 1 && data.byLeadId && typeof data.byLeadId === 'object' && !Array.isArray(data.byLeadId) ? data : undefined;
}

export function leadSource(s: State, lead: Lead): string {
  const value = sourceData(s)?.byLeadId[lead.id];
  return typeof value === 'string' ? value : '';
}

export function sourceOptions(s: State): string[] {
  return [...new Set([SIC_SEARCH_SOURCE, ...Object.values(sourceData(s)?.byLeadId || {})].filter(Boolean))].sort();
}

export function setLeadSource(s: State, lead: Lead, value: string, expected: string) {
  const data = sourceData(s);
  if (s.meta.leadSources !== undefined && !data) throw Error('This lead source format requires a newer version of SalesOS.');
  if (leadSource(s, lead) !== expected) throw Error('The lead source changed. Reopen the prospect to review it.');
  const clean = value.trim().replace(/\s+/g, ' ');
  if (clean.length > 100) throw Error('Keep the lead source within 100 characters.');
  const label = sourceOptions(s).find(option => option.toLowerCase() === clean.toLowerCase()) || clean;
  if (label === expected) return;
  const byLeadId = {...data?.byLeadId};
  if (label) byLeadId[lead.id] = label;
  else delete byLeadId[lead.id];
  s.meta.leadSources = {version: 1, byLeadId};
}

export function sourceResults(s: State, now: Date) {
  const history = conversationIndex(s, now);
  const meetings = new Set(s.activities.filter(a =>
    a.type === 'Call' && (a.callOutcome === 'meeting_booked' || a.outcome === 'Meeting booked')
    && Date.parse(a.at) <= +now
  ).map(a => a.leadId));
  const buckets = new Map<string, {source: string; companies: number; fit: number; called: number; spoke: number; meetings: number; trades: number}>();
  for (const lead of s.leads) {
    const source = leadSource(s, lead);
    let row = buckets.get(source);
    if (!row) {
      row = {source, companies: 0, fit: 0, called: 0, spoke: 0, meetings: 0, trades: 0};
      buckets.set(source, row);
    }
    row.companies++;
    const assessment = commercialSuitability(s, lead);
    if (assessment.classification === 'likely' || assessment.classification === 'confirmed') row.fit++;
    const calls = history.get(lead.id)?.company;
    if (calls?.calls || calls?.conversation) row.called++;
    if (calls?.conversation) row.spoke++;
    const reached = new Set([lead.stage, ...(lead.reachedStages || [])]);
    if (reached.has('Meeting Booked') || meetings.has(lead.id)) row.meetings++;
    if (reached.has('First Trade')) row.trades++;
  }
  return [...buckets.values()].sort((a, b) => Number(!a.source) - Number(!b.source) || b.companies - a.companies || a.source.localeCompare(b.source));
}
