import type {Activity, Lead, Task} from '../../types';
import {normalized, type Evidence, type Observation, type Recipient, type Signal} from './model';
import {timing} from './timing';

const directStop = /\b(?:stop (?:cold |marketing |sales )?call(?:s|ing)|(?:do not|don't|never) (?:phone|call|ring)|(?:no more|no further) (?:(?:phone|sales|marketing) )?calls|no (?:marketing|sales) calls|do[- ]not[- ]call|doesn't (?:buy|take (?:sales )?calls) (?:over|on) the phone)\b/i;
const reportedStop = /\b(?:(?:asked|told|requested)(?: (?:me|us))? (?:not to (?:call|phone|ring)|to stop (?:calling|phoning|ringing))|(?:no longer|doesn't|does not|don't|do not) wants? (?:to be (?:called|phoned)|(?:any |any more |further )?(?:phone |sales |marketing )?calls)|(?:remove|take) (?:me|us|him|her|them) (?:from|off) (?:your |the )?(?:calling|call|phone) list)\b/i;
const temporaryLimit = /^(?:\s+(?:me|us|him|her|them|back|again|on this number))*[ ,]*(?:today|tomorrow|right now|this (?:morning|afternoon|week|month)|until|before|after|during|over lunch)\b/i;

function phoneInstruction(words: string): 'stop'|'defer'|undefined {
  const s=normalized(words), match=directStop.exec(s)||reportedStop.exec(s);
  if (!match) return;
  const before=s.slice(0,match.index);
  if (/\b(?:didn't|did not|never) (?:ask|say|request|tell)\b[^.!?;]*$/.test(before) ||
      /\b(?:i|we) (?:asked|told|requested)\b/.test(s.slice(0,match.index+match[0].length))) return;
  return temporaryLimit.test(s.slice(match.index+match[0].length))?'defer':'stop';
}

export function phoneStopEvidence(words: string) {
  return pieces(words).find(part=>phoneInstruction(part)==='stop');
}
const sentMail = /\b(?:i|we)(?:'ve| have)?\s+(?:already\s+)?(?:e-?mailed|sent (?:\w+\s+){0,3}(?:e-?mail|recap|comparison))\b|\b(?:e-?mail|recap) (?:was |has been )?(?:already )?sent\b/i;
const positiveMail = /\b(?:ask(?:s|ed)?|request(?:s|ed)?|want(?:s|ed)?|promis(?:e|ed)|agree[d]?|said|can you|could you|please|i(?:'ll| will))\b.{0,55}\b(?:e-?mail|recap|summary|send (?:a |the |us |me )?(?:short |written )?(?:comparison|details|figures))\b|\b(?:e-?mail me|send me (?:an? |the )?(?:e-?mail|summary|comparison|recap))\b/i;
const inboundCall = /\b(?:buyer|customer|they|he|she|[\p{L}-]+)\s*(?:'ll|'d|'s|will|would|agreed to|promised to)\s+(?:give (?:me|us) a call|call (?:me|us|back)|ring (?:me|us|back))\b/iu;
const firstPersonCall = /\b(?:i|we)(?:'ll|'d| (?:will|would|promised to|agreed to))\s+(?:(?:call|ring|phone) (?:back|you|him|her|them)\b|give (?:you|him|her|them) a call\b)/i;
const buyerQuote = /\b(?:buyer|client|customer|he|she|they)(?:\s+(?:said|replied|wrote|told (?:me|us)))?\s*(?:[, :]\s*["“']|:\s*)$/i;
const standaloneEmail = /^(?:(?:the (?:buyer|customer|client)|they|he|she) (?:asked (?:me |us )?to |said[:,]?\s*)|(?:please|just) )*(?:e-?mail (?:me|us|him|her|them)|send (?:me|us|him|her|them) an? e-?mail)(?: please)?[.!?]*$/i;
const outboundCall = /\b(?:call\s?back|callback|cb\b|call (?:me|him|her|them|us|again)|try (?:me |him |her |us )?(?:again|next|on |mon|tue|wed|thu|fri)|(?:suggested|asked|agreed|requested|wants?).{0,24}(?:reconnect|reach out|call)|reconnect(?:ing)? (?:in|around)|reach out in the new year)\b/i;
const futureSuggestion = /\b(?:we could|i could|i might|might be worth|consider (?:calling|sending)|if (?:i|we) (?:call|send)|i (?:offered|suggested) to|should i|did not ask|didn't ask|did not request|didn't request|no need to (?:call|send)|no (?:call ?back|quote|email) (?:was )?(?:requested|required))\b/i;
const conditionalTrade = /\b(?:price|quote)\b.{0,60}\b(?:when|if|on (?:our|the|their) next)\b.{0,35}\b(?:trade|payment|transfer)\b|\b(?:compar\w*|rate comp\b|benchmark)\b.{0,83}\b(?:next|upcoming|when|once)\b.{0,35}\b(?:trade|payment|deal)\b|\b(?:next|when|once)\b.{0,45}\b(?:trade|payment)\b.{0,65}\bcompar\w*/i;
const requestPrice = /\b(?:(?:can|could|would) you (?:please )?(?:price|quote)|(?:please|need(?:s)?|request(?:s|ed)?|ask(?:s|ed)? for|wants?) (?:us to |a |an |the |your |our |live |spot |firm |indicative )*(?:quote|price|rate)\b|price (?:this|it) (?:now|today)|quote (?:me|us) (?:now|today|on|for))\b/i;
const issuedPrice = /\b(?:lumon|we|i)\s+(?:(?:have|has|already|just) )*(?:quoted\b|(?:issued|sent|gave|provided|offered)\s+(?:(?:the|a|our|them|him|her|buyer|client|firm|live|spot) )*(?:quote|price|rate)\b)|\b(?:quote|price) (?:was |has been )?(?:issued|given) by (?:us|lumon)\b/i;
const tookInstruction = /\b(?:lumon|we|i)\s+(?:(?:have|has|already|just) )*(?:accepted (?:the |their |a |the buyer's )*(?:dealing |trade )?instruction|booked (?:the |their |a )?(?:trade|deal))\b|\b(?:instruction|trade) (?:was |has been )?(?:accepted|booked) by (?:lumon|us)\b/i;
const signature = /\b(?:waiting|awaiting|outstanding|pending|unsigned|needs? to sign|still (?:has|have) to sign|has(?:n't| not) signed)\b.{0,65}\b(?:sign\w*|paperwork|registration|form|document|agreement)|\b(?:signature|registration form|paperwork) (?:is |still )*(?:outstanding|pending|unsigned)\b/i;

export function recipientFor(lead: Lead, id?: string | null): Recipient {
  const person = lead.contacts.find(c=>c.id===id);
  return {id:person?.id||null,name:person?.name||'Contact unconfirmed'};
}

function mailSubject(words: string) {
  if (/compar|benchmark/i.test(words)) return 'comparison';
  if (/sign(?:ature|ing)|registration/i.test(words)) return 'signature';
  if (/invoice/i.test(words)) return 'invoice';
  if (/brochure|product guide/i.test(words)) return 'product information';
  return undefined;
}

function mentioned(lead: Lead, words: string): Recipient | undefined {
  const input = ' '+normalized(words).replace(/[^\p{L}\p{N}]+/gu,' ')+' ';
  const contenders = lead.contacts.filter(c=>{
    const full = normalized(c.name).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    return full && (input.includes(' '+full+' ') || input.includes(' '+full.split(' ')[0]+' '));
  });
  if (contenders.length===1) return recipientFor(lead,contenders[0].id);
}

export function relatedPerson(lead: Lead, words: string, speaker: Recipient): Recipient | undefined {
  // Direction matters. A mentioned colleague is never a substitute for an unattributed speaker.
  const match = words.match(/(?:\b(?:speak|talk|reach out|referred me|referred us) to\s+|\b(?:call|email|contact)\s+(?!(?:me|us|you|him|her|them|back|again|in|for|on)\b))([\p{L}'’-]+(?:\s+[\p{Lu}][\p{L}'’-]+)?)|\b([\p{L}'’-]+)\s+(?:handles|owns|manages|deals with)\b/iu);
  if (!match) return;
  const name=(match[1]||match[2]).split(/\s+(?:from|who|she|he|the|and|handles|for|at|in|on|of)\b/i)[0].trim();
  if (/^(?:he|she|they|i|we|buyer|someone|it|me|instead|because|explaining|asking|regarding|about|requested|to|with|later|finance|again|their|recipient|address|contact|was|sent|already|and|regarding|first|only|if|a|an|the|them|our|your|my|their|this|that|yourself)\b/i.test(name)) return;
  const known=mentioned(lead,name);
  if (known?.id===speaker.id && known) return;
  return known || {id:null,name:name[0].toUpperCase()+name.slice(1)};
}

const pieces = (s: string) => s.split(/(?<=[.!?;])(?:\s+|$)|\n+|\s+(?:and|but)\s+(?=(?:(?:the buyer|i|we|he|she|they) (?:will|asked|said|promised)|asked (?:for|me)|(?:can|could) you|(?:then )?(?:call me|email me)|(?:please |also )(?:send|email|call)))/i).map(v=>v.trim()).filter(Boolean);

export function observations(lead: Lead, activity: Activity, task?: Task): Observation[] {
  const source = activity.type;
  if (!['Call','Task','Email','Opportunity','Buyer Readiness','Pipeline','Contact'].includes(source)) return [];
  const speaker = recipientFor(lead,activity.contactId===undefined ? task?.contactId : activity.contactId);
  const result: Observation[]=[];
  let related: Recipient | undefined;
  let activePrice: Observation | undefined;
  const add=(kind: Signal, evidence: Evidence, recipient=speaker, extra: Partial<Observation>={})=>{
    result.push({kind,evidence,recipient,...extra});
  };
  const evidence=(words: string): Evidence=>({words,at:activity.at,id:activity.id,source:source==='Call'?'Call note':source});
  const direct = source==='Call'||source==='Email';
  const text=pieces([activity.notes,activity.followUpNotes].filter(Boolean).join('\n'));
  const delivery = /\bemail sent\b/i.test(activity.outcome) && !/prepared|export|draft|copied/i.test(activity.outcome);
  if (delivery) add('thread',evidence(activity.outcome),speaker,{topic:mailSubject([activity.emailSubject,task?.title,activity.notes].join(' '))});
  if (/\b(?:email reply received|buyer replied)\b/i.test(activity.outcome)) add('received',evidence(activity.outcome));
  if (activity.outcome==='Meeting booked' && source==='Call') add('meeting',evidence(activity.notes||activity.outcome));
  for (const words of text) {
    const s=normalized(words), e=evidence(words), window=timing(words,activity.at);
    if (source==='Contact' || (source==='Task' && /snoozed|skipped|copied|exported|prepared/i.test(activity.outcome))) continue;
    const phone=phoneInstruction(s);
    if (phone) add(phone==='stop'?'stopCalls':'cancelCall',e);
    if (/\b(?:uses?|using|customer of|account with) (?:us already|lumon(?: already)?)\b/.test(s)) add('customerCheck',e);
    if (!phone && /\b(?:no callback (?:was |is )?(?:date )?agreed|didn't agree (?:to |a )?call)\b/.test(s)) {
      add('cancelCall',e);
      continue;
    }
    if (futureSuggestion.test(s)) continue;
    if (/\b(?:if (?:they|he|she|the buyer) (?:asks?|wants?|requests?)|hypothetical|for example|suggested a meeting|offered to compare|might (?:request|ask)|draft(?:ed)? (?:an? |the )?email)\b/.test(s)) continue;
    const person=relatedPerson(lead,words,speaker);
    if (person && (/\b(?:handles|manages|owns|speak to|talk to|reach out to|referred)\b/.test(s))) {
      related=person;
      add('referral',e,person,{author:speaker.name});
    }
    if (/\b(?:my reminder|i(?:'ll| will) (?:review|check back)|remind me|seller reminder|follow up (?=(?:in )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))|worth (?:going back|revisiting))\b/.test(s) && window) {
      add('reminder',e,speaker,{window,author:'You'});
      continue;
    }
    const negative = /\b(?:not (?:yet )?(?:sent|requested|issued|booked|accepted|completed|registered|opened|quoted)|(?:haven't|didn't|hasn't|never) (?:sent|send|asked|ask|quote|book|accept|open|register)|no (?:quote|price) (?:was |has been )?(?:issued|requested))\b/.test(s);
    if (!negative && sentMail.test(s)) {
      add('thread',e,mentioned(lead,words) || related || speaker,{author:'You',topic:mailSubject(words)});
      continue;
    }
    if (!negative && tookInstruction.test(s)) add('booked',e);
    else if (!negative && issuedPrice.test(s)) add('issued',e);
    else if (!negative && /\b(?:buyer|client|they|she|he)\s+(?:accepted (?:our|the) (?:quote|price)|(?:gave|sent|placed) (?:a |the |their )?(?:dealing |trade )?instruction)/.test(s)) add('instructed',e);
    else if (conditionalTrade.test(s)) add('tradeWindow',e,speaker,{window:{label:'When the next trade arises'}});
    else if (!negative && requestPrice.test(s)) {
      add('price',e,speaker,{window});
      activePrice=result[result.length-1];
    } else if (activePrice && /^(?:buy|sell|pay|receive|amount|value date|settling|for value|direction|currency pair)\b/i.test(words)) {
      activePrice.evidence={...activePrice.evidence,words:activePrice.evidence.words+' '+words};
    } else activePrice=undefined;
    if (signature.test(s)) add('signature',e);
    else if (!negative && /\b(?:account (?:is (?:now )?|was |has been )(?:open|opened)|account opening (?:confirmed|completed))\b/.test(s)) add('opened',e);
    else if (!negative && /\b(?:registration (?:is |was |has been )?(?:complete[d]?|confirmed)|(?:has |have )?(?:completed registration|registered successfully))\b/.test(s)) add('registered',e);
    else if (!negative && /\b(?:buyer|he|she|they|client) (?:has |have )?signed (?:the |their )?(?:form|registration|paperwork|agreement)\b/.test(s)) add('signed',e);
    if (/\b(?:will|would|'ll) (?:review|consider|look (?:at|over))\b|\b(?:will|would) (?:respond|reply|get back in touch)\b/.test(s)) {
      if (!/\b(?:i|we|lumon) (?:will|would)/.test(s)) add('buyerReview',e,speaker,{window});
    }
    if (/\b(?:buyer|customer|client|he|she|they)\s*(?:will|'ll|agreed to|promised to) (?:send|share|provide|forward|e-?mail)\b/.test(s)) add('buyerInfo',e,speaker,{window});
    if (!negative && positiveMail.test(s) && !/\b(?:buyer|he|she|they) (?:will|'ll|promised to) (?:e-?mail|send (?:a |the )?(?:recap|summary))\b/.test(s)) {
      const explicitSwitch=/\binstead\b|\bemail only\b/.test(s);
      const emailInstead=explicitSwitch||standaloneEmail.test(s);
      const kind=emailInstead?'emailInstead':/\brecap|summary\b/.test(s)?'recap':'email';
      add(kind,e,person||speaker,{window,author:/\bpromised|\bi(?:'ll| will)\b/.test(s)?'You':speaker.name,topic:mailSubject(words),replaces:explicitSwitch});
    }
    if (/\b(?:text (?:me|him|her)|asked (?:me )?to text)\b/.test(s)) add('text',e);
    if (!phone && !person && !/\b(?:email instead|no callback|stop calling|don't call|do not call|phone number)\b/.test(s)) {
      const first=firstPersonCall.exec(s);
      if (first && direct) {
        const prefix=s.slice(0,first.index);
        if (buyerQuote.test(prefix)) add('buyerCall',e,speaker,{window});
        else if (/["“]\s*$/.test(prefix) && !/\b(?:i|we) (?:said|replied|wrote|told (?:him|her|them))\s*[,:]?\s*["“]\s*$/.test(prefix)) add('review',e,speaker,{author:'Speaker unconfirmed'});
        else add('callback',e,speaker,{window,author:'You'});
      } else if (inboundCall.test(s)) add('buyerCall',e,speaker,{window});
      else if (outboundCall.test(s) && !/\b(?:i called|call was|called today|left voicemail|attempted)\b/.test(s) && (direct||source==='Buyer Readiness'||source==='Opportunity'))
        add('callback',e,speaker,{window,replaces:/\binstead|reschedul|moved to\b/.test(s)});
    }
    if (/\b(?:wasn't|isn't|not) interested\b|\bno (?:central )?fx (?:anymore|requirement)\b/.test(s)) add('decline',e);
  }
  // The structured disposition is evidence when the note contains no different direction.
  if (source==='Call' && activity.outcome==='Callback requested' && !futureSuggestion.test(activity.notes||'') && !result.some(x=>['callback','buyerCall','emailInstead','email','text','cancelCall','stopCalls','referral','review'].includes(x.kind)))
    add('callback',evidence(activity.notes||activity.outcome),speaker,{window:timing(activity.notes||'',activity.at)});
  return result;
}
