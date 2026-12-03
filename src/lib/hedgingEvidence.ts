import type {Lead} from '../types';
import {core} from './core';

const statuses = ['yes', 'no', 'group', 'natural', 'unclear'] as const;
export type HedgeStatus = typeof statuses[number];
export type HedgeEvidence = {status: HedgeStatus; evidence: string; source: string; date: string};

export function validHedgeEvidence(value: unknown): value is HedgeEvidence {
  const item = value as Partial<HedgeEvidence> | null;
  return !!item && statuses.includes(item.status as HedgeStatus)
    && typeof item.evidence === 'string' && !!item.evidence.trim() && item.evidence.length <= 500
    && typeof item.source === 'string' && !!item.source.trim() && item.source.length <= 15000
    && typeof item.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(item.date) && core.validPastDate(item.date);
}

const signals = {
  yes: {mark:'✓', label:'Yes', tone:'positive'},
  group: {mark:'✓', label:'Group reported', tone:'positive'},
  no: {mark:'✕', label:'Explicitly no', tone:'negative'},
  natural: {mark:'≈', label:'Natural offset', tone:'partial'},
  unclear: {mark:'?', label:'Unconfirmed', tone:'unknown'},
};

export function hedgingSignal(lead: Lead, saved?: HedgeEvidence) {
  const record = validHedgeEvidence(saved) ? saved : null;
  // These are the user's selected "Products used" checkboxes in FX Discovery.
  // A spot selection is compatible with other products and says nothing about hedging.
  const products = (lead.fx?.products || []).filter(p => p === 'Forwards' || p === 'Options');
  const discovery = products.length ? 'FX Discovery records ' + products.join(' and ').toLowerCase() + ' as used.' : '';
  if (discovery && record?.status === 'no') {
    return {...signals.unclear, label:'Check evidence', discovery, record};
  }
  if (discovery) return {...signals.yes, label:products.join(' + '), discovery, record};
  return {...signals[record?.status || 'unclear'], discovery, record};
}
