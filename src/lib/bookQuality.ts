import type {Lead, State} from '../types';
import type {FocusClassification} from './workQueues';
import {core} from './core';
import {commercialSuitability} from './commercialSuitability';
import {callPreparation} from './callPreparation';
import {companiesHouse, websiteUrl} from './companyResearch';
import {companyIdentity, companyDomain} from './seniorRoles';
import {countrySections, findingLines, recordedCountries} from './countryEvidence';
import {hedgingSignal} from './hedgingEvidence';
import {dateAge} from './intelligence/evidence';
import {contactAllowed, suppressed, usableMethod} from './intelligence/eligibility';

const tiers = ['Opportunity','Confirmed FX','Likely £1m+ FX','International evidence','Discovery','On hold','Excluded'] as const;

export type BookQuality = {
  tier:typeof tiers[number]; rank:number; reason:string; gap:string;
  companyNumber:boolean; duplicate:boolean; likely:boolean; confirmedAnnual:boolean; description:boolean; countries:boolean;
  international:boolean; currency:boolean; confirmedFX:boolean; provider:boolean;
  paymentTiming:boolean; hedging:boolean; hedgeStatus:string; source:boolean;
  phone:boolean; email:boolean; linkedin:boolean; linkedinConnected:boolean;
  phoneVerified:boolean; emailVerified:boolean; linkedinVerified:boolean;
  suppressed:boolean; reserve:boolean; crm:'cleared'|'expired'|'unknown'|'hold';
  status:string; excluded:boolean;
};

const present = (value?:string) => typeof value==='string' && !!value.trim() &&
  !/^(?:unknown|none|not (?:known|recorded|provided|confirmed|available)|unconfirmed|tbd|n\/a|[-–—?])\.?$/i.test(value.trim());
const currencies = new Set(typeof Intl.supportedValuesOf==='function'
  ? [...Intl.supportedValuesOf('currency'),'CNH']
  : 'GBP USD EUR CAD AUD NZD CHF JPY CNY CNH AED HKD SEK NOK DKK SGD PLN ZAR'.split(' '));
export function validFxPair(pair:string):boolean{
  const match = typeof pair==='string' && /^([A-Z]{3})\s*\/\s*([A-Z]{3})$/.exec(pair.trim().toUpperCase());
  return !!match && match[1]!==match[2] && currencies.has(match[1]) && currencies.has(match[2]);
}

const hasLink = (text?:string) => (text?.match(/https?:\/\/[^\s;<>"]+/gi)||[])
  .some(value=>websiteUrl(value.replace(/[.,)\]]+$/,''))!==null);
// A company URL or a country label alone does not establish overseas activity.
// Check individual factual sentences so a separate FX caveat stays separate.
const uncertain = /\b(?:no|none|not|never|without|unknown|unverified|unconfirmed|unclear|unproven|potential(?:ly)?|possible|possibly|may|might|could|likely|plans?|planning|intends?|check|verify|whether|hypothesis|(?:uk|domestic)[ -]only|only (?:uk|domestic))\b|n['’]t\b|\?/i;
const trade = /\b(?:imports?|importing|imported|exports?|exporting|exported)\s+(?:[a-z0-9£€$]+)|\b(?:importer|exporter)s?\b|\b(?:import|export) (?:sales|revenues?|volumes?)\b/i;
const activity = /\b(?:sells?|sold|sales|revenues?|turnover|clients?|customers?|suppliers?|distributors?|partners?|subsidiar(?:y|ies)|offices?|branches|sites?|factories|employees?|payroll|contractors?|ships?|shipping|deliver(?:s|ies)|distributes?|buys?|purchases?|sources?|sourcing|operates?|operations|invoices?|payments?|receipts?|billing)\b/i;
const abroad = /\b(?:international(?:ly)?|overseas|abroad|foreign|cross[ -]border|outside (?:the )?uk|worldwide|globally|eu|europe(?:an)?|usa|united states|canad(?:a|ian)|asia(?:n)?|australia(?:n)?|[2-9]\d* countries|\d{2,} countries)\b/i;
function crossBorder(text:string, countries:string){
  const places = recordedCountries(countries).split(/[;,\n]/).map(name=>name.trim().toLowerCase())
    .filter(name=>name.length>=3 && !/^(?:uk|gb|gbr|great britain|united kingdom|england|scotland|wales|northern ireland)$/.test(name));
  return text.replace(/https?:\/\/\S+/gi,'').split(/[;\n]|\.\s+/).some(line=>{
    if(uncertain.test(line)) return false;
    if(trade.test(line)) return true;
    const words = ' '+line.toLowerCase().replace(/[^\p{L}]+/gu,' ')+' ';
    return activity.test(line) && (abroad.test(line) || /\bUS\b/.test(line) || places.some(place=>words.includes(' '+place+' ')));
  });
}

function internationalEvidence(lead:Lead,prep:ReturnType<typeof callPreparation>){
  const {context,findings} = countrySections(lead.internationalActivityEvidence||'');
  const companySource = hasLink(lead.descriptionSources)||hasLink(lead.researchSources);
  const claims = [
    {fact:context,source:companySource||hasLink(context)},
    {fact:prep?.internationalEvidence||'',source:hasLink(prep?.sources)||hasLink(prep?.internationalEvidence)},
    ...findings.map(block=>{
      const lines = findingLines(block,lead.descriptionSources||'');
      return {fact:lines.find(line=>line.startsWith('Source finding: '))?.slice(16)||'',
        source:lines.some(line=>line.startsWith('Source: ') && hasLink(line))};
    })
  ];
  // Never borrow a URL from unrelated prep, a different finding or a hedge.
  const facts = claims.filter(c=>crossBorder(c.fact,lead.countriesMentioned||''));
  return {international:facts.length>0,sourced:facts.some(c=>c.source),source:claims.some(c=>c.source)};
}

function registration(lead:Lead) {
  const companyNumber = (lead.companyNumber||'').replace(/\s/g,'').toUpperCase();
  return companiesHouse({company:lead.company,companyNumber}).exact && companyNumber!=='00000000' ? companyNumber : '';
}

// A shared parent website or contact is insufficient. A name and domain can
// support a review only when one registration is missing and none conflict.
function identities(leads:Lead[]){
  const numbers = new Map<string,string>(), first = new Map<string,string>();
  const groups = new Map<string,string[]>(), duplicates = new Set<string>();
  for(const lead of leads){
    const number = registration(lead);
    numbers.set(lead.id,number);
    if(number){
      const existing = first.get(number);
      if(existing) duplicates.add(existing).add(lead.id);
      else first.set(number,lead.id);
    }
    const name = companyIdentity(lead.company), host = companyDomain(lead.companyDomain);
    if(!name || !host) continue;
    const key = name+'@'+host;
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(lead.id);
  }
  for(const ids of groups.values()){
    if(ids.length>1 && new Set(ids.map(id=>numbers.get(id)).filter(Boolean)).size<=1)
      ids.forEach(id=>duplicates.add(id));
  }
  return {numbers,duplicates};
}

function clearance(lead:Lead, now:Date):BookQuality['crm']{
  if(lead.crmClearance==='hold') return 'hold';
  const age = dateAge(lead.crmCheckedAt,now);
  if(lead.crmClearance!=='cleared'||age===null||age<0) return 'unknown';
  return age>30?'expired':'cleared';
}

// Usable contact data includes unverified routes, just as in Focus. This never
// grants clearance, unpauses a prospect or recommends contacting them.
const verified = {phone:'phoneVerified',email:'emailVerified',linkedin:'linkedinVerified'} as const;
function channels(s:State, lead:Lead){
  const routes = {phone:false,email:false,linkedin:false,linkedinConnected:false,
    phoneVerified:false,emailVerified:false,linkedinVerified:false};
  for(const person of lead.contacts){
    if(!contactAllowed(s,lead,person)) continue;
    for(const method of person.methods){
      if(method.doNotCall || !usableMethod(method)) continue;
      const kind = method.kind==='mobile'?'phone':method.kind;
      if(!Object.hasOwn(verified,kind)) continue;
      routes[kind] = true;
      if(method.status==='valid') routes[verified[kind]] = true;
      if(kind==='linkedin' && person.linkedinConnected) routes.linkedinConnected=true;
    }
  }
  return routes;
}

export function bookQuality(s:State,now:Date,classes:Map<string,FocusClassification>):Map<string,BookQuality>{
  const result = new Map<string,BookQuality>();
  const {numbers,duplicates} = identities(s.leads);
  for(const lead of s.leads){
    const work = classes.get(lead.id), assessment = commercialSuitability(s,lead);
    const review = callPreparation(s,lead), fx = lead.fx, routes = channels(s,lead);
    const companyNumber = !!numbers.get(lead.id), duplicate = duplicates.has(lead.id);
    const crm = clearance(lead,now), reserve = lead.leadPool==='reserve';
    const blocked = suppressed(s,lead);
    const description = present(lead.businessDescription), countries = present(recordedCountries(lead.countriesMentioned));
    const provider = present(fx.provider), paymentTiming = present(fx.paymentTiming);
    const currency = (lead.currenciesConfirmed||'').toUpperCase().split(/[\s,;/|·]+/).some(code=>currencies.has(code));
    const confirmedFX = fx.flows.some(f=>f.confidence==='confirmed' && Number.isFinite(f.amount) && f.amount>0 &&
      currencies.has(f.currency?.toUpperCase()) && (!f.pair || validFxPair(f.pair)) &&
      ['annual','quarterly','monthly','weekly','one-off'].includes(f.period));
    const hedge = hedgingSignal(lead,(dateAge(review?.hedging?.date||'',now)??-1)>=0?review?.hedging:undefined);
    const hedging = hedge.tone==='positive' && (!!hedge.discovery || hedge.record?.status==='yes');
    const {international,sourced,source:companySource} = internationalEvidence(lead,review);
    const source = companySource || hasLink(hedge.record?.source) || hasLink(assessment.source);
    const reviewed = assessment.attested===true && (dateAge(assessment.sourceDate,now)??-1)>=0 &&
      (!assessment.at || Date.parse(assessment.at)<=+now) && core.commercialApproved(assessment) &&
      (!assessment.annualFxGBP || Number.isFinite(Number(assessment.annualFxGBP)));
    const likely = reviewed && assessment.classification==='likely' &&
      (!assessment.annualFxGBP || Number(assessment.annualFxGBP)>=1_000_000);
    const confirmedAnnual = reviewed && assessment.classification==='confirmed';
    // Qualification can itself be inferred by Focus from the same flow.
    // Do not re-admit a malformed confirmed flow via that weaker check.
    const qualified = work?.category==='qualified' && (confirmedFX || !fx.flows.some(f=>f.confidence==='confirmed'));
    const protectedWork = work?.bestFit==='opportunity' || qualified;
    const excludedCold = !protectedWork && !core.commercialAutoEligible(s,lead);
    let rank:number, reason:string;
    if(blocked){rank=7;reason='Company contact is suppressed.'}
    else if(lead.stage==='First Trade'){rank=7;reason='First trade recorded. Acquisition complete.'}
    else if(lead.status!=='Active'){rank=lead.status==='Negative Nurture'?6:7;reason='Saved status · '+lead.status}
    else if(excludedCold){
      rank=assessment.researchHold?6:7;
      reason=assessment.researchHold?'Commercial research hold.':work?.category==='small_business'?'Assigned to Small Business.':
        assessment.override==='exclude'?'Excluded from cold prospecting.':'Reviewed below £1m annual FX.';
    }
    else if(work?.bestFit==='opportunity'){rank=1;reason='Buyer interest or a commercial milestone is recorded.'}
    else if(confirmedFX || confirmedAnnual || qualified){
      rank=2;reason=confirmedAnnual?'Reviewed actual annual FX of £1m or more.':
        confirmedFX?'FX discovery records a confirmed flow.':'Meaningful FX activity is recorded.';
    }
    else if(likely){rank=3;reason='Reviewed cross-border activity suggests £1m+ FX. Volume remains unconfirmed.'}
    else if(sourced){rank=4;reason='International activity is sourced. Currency exposure needs checking.'}
    else {rank=5;reason='No confirmed FX or sourced international activity yet.'}

    // Identity comes before contact enrichment. Never suggest going around a hold.
    const gap = rank>=6?'Keep outside active prospecting.':
      duplicate?'Check the possible duplicate before treating this as another company.':
      !companyNumber?'Verify the legal entity and registration number.':
      crm==='hold'?'Verify ownership internally. Reassignment requires approval.':
      rank===1?'Check the agreed next step and date.':
      !description?'Add a short description of the business.':
      rank===5 && !international?'Check for overseas customers, suppliers or payroll.':
      rank===5 && !sourced?'Link the original international evidence.':
      !confirmedFX?'Confirm which currencies the business exchanges and how often.':
      !paymentTiming?'Establish the next payment window.':
      !provider?'Identify the current provider.':'Review the next buying decision.';
    result.set(lead.id,{tier:tiers[rank-1],rank,reason,gap,likely,confirmedAnnual,description,countries,international,currency,
      confirmedFX,provider,paymentTiming,hedging,hedgeStatus:hedge.label,source,...routes,
      companyNumber,duplicate,suppressed:blocked,reserve,crm,status:lead.status,excluded:rank>=6});
  }
  return result;
}
