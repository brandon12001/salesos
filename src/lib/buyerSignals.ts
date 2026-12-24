// Review hints for one interaction note. A match is never confirmation of
// permission, a meeting, a trade, or any other stage or readiness change.
export type BuyerSignalKind = 'stop'|'decline'|'bounce'|'wait'|'referral'|'invitation'|'onboarding'|'payment'|'pricing';
export type BuyerSignal = {kind:BuyerSignalKind; quote:string};

// A note may describe the buyer promising to call us, even if the outcome
// dropdown says "Callback requested". Preserve the note for human review.
const inbound = /\b(?:he|she|they|buyer|customer|client|contact|fd|cfo)(?: (?:said|promised|agreed)(?: that)?(?: (?:he|she|they))?)?(?: will| would| was going to| is going to| to|'ll|'d|'s) (?:give (?:me|us) a (?:call|ring)|(?:call|ring|phone)(?: me| us)? back|(?:come|get) back(?: to (?:me|us))?|(?:call|ring|phone) (?:me|us)|revert)\b/gi;
export function buyerWillRespond(text:string){
 return text.replace(/[’‘]/g,"'").search(inbound)>=0;
}

// Safety and timing take precedence when a note contains several signals.
// Require phrases: e.g. "sent email", "in a meeting" and "happy with bank"
// alone say nothing about delivery, a booking, or a refusal.
const rules: [BuyerSignalKind, RegExp[]][] = [
  ['stop', [
    /\b(?:do not|don't|never|not to|stop|no (?:more|further)) (?:all )?(?:cold |phone )?(?:(?:call|ring|contact|e-?mail|text)(?:s|ing)?|phon(?:e|ing)|messag(?:e|ing)|get in touch)\b/gi,
    /\b(?:asked|requested) (?:for no (?:calls|contact|emails)|(?:not to|to not) be (?:called|contacted|emailed)|(?:to be )?removed|removal)\b/gi,
    /\b(?:remove (?:me|us|(?:my|his|her|their) (?:details|number|email))|take (?:me|us) off|be removed from (?:your |the )?(?:calling |mailing )?list)\b/gi,
    /\b(?:opted[ -]out|unsubscribe(?:d)?(?! (?:link|button|footer))|dnc)\b/gi,
    /\bno (?:cold |phone )?(?:calls|emails)(?: (?:please|allowed|wanted)\b|(?=[.!;,]|$))/gi,
    /\b(?:doesn't|does not|don't|do not) want (?:any |further |more )?(?:calls|emails|contact|to be (?:called|contacted|emailed))\b/gi,
  ]],
  ['decline', [
    /\b(?:not interested|declined (?:to (?:speak|discuss|proceed)|the (?:offer|proposal|comparison))|(?:chose|chosen|selected|went with|decided to go with|signed with) (?:another|a different) (?:provider|solution|broker|bank))\b/gi,
    /\b(?:no (?:current )?(?:fx|currency) (?:need|requirement|exposure)s?|no (?:current )?need (?:for (?:fx|currency)|to (?:switch|change|compare))|not looking to (?:switch|change))\b/gi,
    /\b(?:no interest|no fx|no need)\b(?=[.!;,]|$)/gi,
  ]],
  ['bounce', [
    /\b(?:e-?mail|message|address|it) (?:was |has )?bounced\b|\b(?:hard|soft) bounce\b|\b(?:undeliverable|delivery (?:failed|failure)|address rejected|could not be delivered)\b/gi,
    /\bbounced(?: back)?(?= e-?mail\b)|(?:^|[.;,] {0,3})bounced(?: back)?(?=[.,;!]|$)/gi,
  ]],
  ['wait', [
    inbound,
    /\b(?:ask|try|ring|check with) (?:him|her|them|me|us) (?:again )?(?:in|after) (?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|the new year)\b/gi,
    /\b(?:call|contact|speak to|ring|reconnect with) (?:him|her|me|us|them) (?:back )?(?:in|after|once|when|next|around|later|from)\b/gi,
    /\b(?:call|ring|contact) (?:(?:him|her|me|us|them) (?:back )?|back )(?:on |at |for )?(?:tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,4}(?:st|nd|rd|th|am|pm)?(?=[:./ -]|$))/gi,
    /\b(?:agreed to|requested|asked for) (?:a )?(?:call|callback|follow[ -]?up|meeting) (?:in|after|once|when|next|around|later|from)\b/gi,
    /\b(?:wait|hold off|come back|callback|call back|follow[ -]?up|reconnect|contact|revisit) (?:until |in |for |after )?q[1-4]\b/gi,
    /\b(?:will|would|'ll|to) (?:(?:come|get) back to (?:me|us|you)|revert)\b|\b(?:they|buyer|she|he|i|we)(?: will| would|'ll) (?:come|get|call) back(?=[.!;,]|$)/gi,
    /\b(?:asked|requested) (?:us |me )?(?:to )?(?:wait|defer|hold off|be called back|call (?:him |her |them |me )?back|(?:a )?callback)\b/gi,
    /\bno (?:calls|emails|contact) (?:before|until)\b/gi,
    /\b(?:call(?:back| (?:me |him |her |them )?back)?|reconnect|follow[ -]?up|revisit|contact|review|check back|speak again|ring back) (?:me |him |her |them )?(?:after|around|next|later|once|when|towards|in (?=\d|a |the |[a-z]+ (?:days?|weeks?|months?|years?)))\b/gi,
    /\b(?:wait until|hold off until|not before|asked for|requested|call(?:back| (?:me |him |her |them )?back)?|follow[ -]?up|reconnect|reconvene|contact|review|revisit) (?:me |him |her |them )?(?:in |for )?(?:the )?(?:new year|next (?:week|month|quarter|year)|mid[ -]year|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi,
  ]],
  ['payment', [
    /\b(?:first|initial) (?:\w{3} )?(?:supplier )?(?:payment|trade|transaction|transfer|settlement)\b|\bnext (?:\w{3} )?(?:supplier )?payment (?:due|in|on|expected|planned)\b|\b(?:payment|settlement) (?:due|expected|delayed|pending|failed|planned|outstanding)\b/gi,
    /\baccount (?:is |now |was )?(?:open(?:ed)?|activated|live)\b|\b(?:activation|account opening) confirmed\b/gi,
  ]],
  ['onboarding', [
    /\b(?:onboarding|kyc|docusign|proof of address|awaiting (?:a )?signature|outstanding (?:documents|paperwork|docs)|(?:documents|docs|signature|paperwork) (?:pending|outstanding|missing|signed))\b/gi,
    /\b(?:signed|unsigned|submitted|forwarded|sent|started|completed) (?:the |an |their )?(?:application|paperwork)\b|\bapplication (?:was |is )?(?:sent|signed|unsigned|submitted|pending|forwarded|started|completed|accepted|approved|outstanding)\b/gi,
  ]],
  ['invitation', [
    /\b(?:meeting|invite|invitation|appointment|slot) (?:is |was )?(?:sent|booked|confirmed|agreed|accepted|pending|declined|cancelled|postponed|rescheduled|awaiting acceptance|not (?:yet )?(?:accepted|confirmed))\b/gi,
    /\b(?:accepted|postponed|rescheduled|declined|cancelled|confirmed|booked|sent|agreed to) (?:an? |the |our )?(?:calendar |meeting |revised )?(?:invite|invitation|meeting|appointment|slot)\b/gi,
  ]],
  ['referral', [
    // Common shorthand in call notes. These are prompts to verify a handover,
    // never an automatic person match or permission to switch recipients.
    /\b(?:speak to|contact|talk to|ask for|reach out to) (?:[a-z][a-z'-]* ){1,2}(?:(?:from|in|the) )?(?:finance|treasury|accounts|cfo|fd|finance director)\b/gi,
    /\bhandles (?:that|it|fx|the payments|the currency)[.,; ]{1,5}(?:please )?(?:contact|call|email|speak to) (?:her|him|them)\b/gi,
    /\b(?:referred|directed|pointed|introduced|passed) (?:me |us )?(?:on )?to\b|\b(?:introduction|intro|referral) to\b|\bput (?:me|us) in touch with\b/gi,
    /\b(?:told|advised|asked) (?:me|us) to (?:speak to|contact|talk to|get in touch with)\b/gi,
    /\b(?:speak to|contact|talk to|ask for) (?:our |the |their )?(?:treasury|fd|cfo|finance|head of finance|accounts)\b|\b(?:treasury|finance|fd|cfo) (?:team )?(?:handles?|manages?|controls?) (?:fx|currency|payments)\b/gi,
  ]],
  ['pricing', [
    /\b(?:agreed to|asked for|requested|open to|happy to do) (?:a |an )?(?:rate|spot|price|pricing|fx) comp(?:arison)?\b/gi,
    /\b(?:asked for|requested|wants?|open to|interested in|would consider|considering) (?:us to |to discuss |a |an )?(?:rate |price |pricing |fx |spot )?(?:comparison|quote|pricing|rates?)\b/gi,
    /\b(?:agreed|happy|wants?|willing|offered) to compare\b|\b(?:locking|lock|fix) (?:in )?(?:q[1-4] )?(?:rates?|cover)\b/gi,
  ]],
];

function excerpt(text:string, index:number, length:number):string {
  // Keep the quoted words exactly as typed, including punctuation and casing.
  const start = Math.max(0, index - 65);
  const end = Math.min(text.length, start + 180, index + length + 75);
  const before = text.slice(start, index).split(/\r?\n/).at(-1) || '';
  const after = text.slice(index, end).split(/\r?\n/)[0];
  return (before + after).trim();
}

// Yield one excerpt per kind so independent restrictions in the same note
// survive. Callers needing only the highest priority hint can stop early.
export function* buyerSignals(text:string):Generator<BuyerSignal> {
  if (typeof text !== 'string' || !text.trim()) return;
  const note = text.trimEnd().replace(/[’‘]/g, "'").replace(/[‐‑–]/g, '-');
  kinds: for (const [kind, patterns] of rules) {
    for (const pattern of patterns) {
      for (const match of note.matchAll(pattern)) {
        const index = match.index;
        const prefix = note.slice(Math.max(0,index-40),index);
        if (/\b(?:no|not|never|hasn't|didn't|without|no evidence of) (?:been |an? |explicitly |actually )?$/i.test(prefix)) continue;
        if (kind==='stop' && /\b(?:click here to|click to|link to) $/i.test(prefix)) continue;
        if (kind==='pricing' && /\b(?:i|we) $/i.test(prefix)) continue;
        yield {kind, quote:excerpt(text,index,match[0].length)};
        continue kinds;
      }
    }
  }
}

export function buyerSignal(text:string):BuyerSignal|null {
  return buyerSignals(text).next().value ?? null;
}
