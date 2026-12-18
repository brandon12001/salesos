import type {Lead, State} from '../types';
import {callPreparation} from './callPreparation';
import {commercialSuitability} from './commercialSuitability';
import {core} from './core';
import {countrySections, recordedCountries} from './countryEvidence';
import {hedgingSignal} from './hedgingEvidence';

// Keep complete statements. Cutting a research paragraph at its first sentence
// can remove a qualification about the payer, the entity or the currency.
function shortNote(value: string | undefined, limit: number) {
  const text = value?.trim().replace(/\s+/g, ' ') || '';
  return text.length <= limit ? text : '';
}

const noClue = 'No specific FX clue recorded — qualify it on the call.';
const discoveryQuestion = 'Which payments, if any, does your team make or receive in another currency?';

function annualFx(state: State, lead: Lead) {
  const record = commercialSuitability(state, lead);
  if (core.commercialApproved(record)) {
    return record.classification === 'confirmed'
      ? {mark:'✓', tone:'positive', label:'£1m+ confirmed', detail:'The research confirms at least £1m a year in currency exchange.'}
      : {mark:'~', tone:'partial', label:'£1m+ likely', detail:'£1m+ a year looks likely. The actual amount still needs confirming.'};
  }
  if (record.classification === 'below' && record.attested && record.basis === 'actual_fx'
    && record.evidence && record.source && core.validPastDate(record.sourceDate)
    && String(record.annualFxGBP ?? '').trim() && Number(record.annualFxGBP) >= 0 && Number(record.annualFxGBP) < 1_000_000) {
    return {mark:'↓', tone:'neutral', label:'Below £1m', detail:'The research puts annual currency exchange below £1m.'};
  }
  return {mark:'?', tone:'unknown', label:'Unknown', detail:'The research gives no confirmed annual amount.'};
}

const knownCodes = new Set(typeof Intl.supportedValuesOf === 'function' ? [...Intl.supportedValuesOf('currency'), 'CNH'] : 'GBP USD EUR CAD AUD NZD CHF JPY CNY CNH AED HKD SEK NOK DKK SGD PLN ZAR'.split(' '));
function currencyCodes(value = '') {
  const codes = [...new Set(value.trim().toUpperCase().split(/[\s,;/|·]+/).filter(Boolean))];
  return codes.length && codes.every(code => knownCodes.has(code)) ? codes : [];
}

export function researchBrief(state: State, lead: Lead) {
  const prep = callPreparation(state, lead);
  const context = countrySections(lead.internationalActivityEvidence || '').context;
  const currencies = shortNote(lead.currenciesConfirmed, 50).replace(/;\s*/g, ', ');
  const countries = shortNote(recordedCountries(lead.countriesMentioned), 70).replace(/;\s*/g, ', ');
  const rawClue = prep ? prep.fxClue : lead.researchRationale;
  const evidence = shortNote(prep?.internationalEvidence, 180) || shortNote(context, 180);
  const fallback = currencies ? 'The research mentions ' + currencies + '. Check which currencies the team exchanges.'
    : countries ? 'The research mentions ' + countries + '. The currency used for payments still needs checking.'
    : 'Check whether this business makes or receives payments in another currency.';
  // Only surface a complete clue or supporting fact next to the question.
  // Keep generic prompts and the longer original scoring notes in the review.
  const callContext = shortNote(rawClue, 220) || evidence;
  const takeaway = prep && !rawClue.trim() ? noClue : callContext || fallback;
  const question = shortNote(prep?.question || lead.callObjective, 180) || discoveryQuestion;
  const scale = annualFx(state, lead);
  return {
    callContext,
    takeaway,
    evidence: evidence && evidence !== takeaway ? evidence : '',
    annualFx: scale.detail,
    scale,
    hedge: hedgingSignal(lead, prep?.hedging),
    currencies: currencyCodes(lead.currenciesConfirmed),
    question,
    check: shortNote(lead.researchReviewFlag, 100),
  };
}

export type ResearchBrief = ReturnType<typeof researchBrief>;
