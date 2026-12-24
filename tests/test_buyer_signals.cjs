const assert = require('node:assert/strict');
const {buyerSignal} = require('../src/lib/buyerSignals.ts');

const notes = {
  stop: [
    'Please don’t call again.', 'Asked for no calls.', 'Asked to be removed from the database.',
    'Requested removal.', 'Take me off your list.', 'Unsubscribed.', 'Stop emailing us.',
    'No further calls.', 'Please remove my details.', 'Do not contact the company.',
    'Asked not to be contacted.', 'Buyer opted out.', 'No calls.', 'Doesn’t want any emails.', 'Please stop all emails.', 'Please do not get in touch.',
  ],
  decline: [
    'Buyer not interested.', 'Chose another solution.', 'No FX requirement.',
    'We have no need to switch.', 'No current FX exposure.', 'Declined to speak.',
  ],
  bounce: [
    'Email bounced.', 'Message was bounced.', 'Delivery failed.', 'Mailbox undeliverable.',
    'Email sent. Hard bounce.', 'Sent intro. Address rejected.', 'Email was sent. It bounced a minute later.',
  ],
  wait: [
    'Ask them in Jan.', 'Try him again after February.',
    'She’ll get back to us.', 'Buyer will come back to me.', 'Asked to wait until Q2.',
    'Call back in February.', 'Requested January.', 'Revisit after renewal.', 'Call in the new year.',
    'Asked me to call back.', 'Hold off until next quarter.', 'Buyer will come back.', 'No calls until January.', 'Call me back in March.',
    'Asked to be called back later.', 'Asked to reconvene in the new year.',
  ],
  referral: [
    'She handles that, call her.', 'Speak to Alex CFO.', 'Reach out to Jo from finance.',
    'Referred to treasury.', 'Pointed me to the FD.', 'Introduced us to finance.',
    'Speak to the CFO.', 'Asked for an intro to treasury.', 'Treasury handles FX.', 'Advised me to speak to Fiona.',
  ],
  invitation: [
    'Invite sent.', 'Meeting postponed.', 'Meeting invite awaiting acceptance.', 'Accepted the revised invitation.',
    'Internal colleague accepted the invite.', 'Booked a meeting.', 'Meeting cancelled.', 'Invite not yet accepted.',
  ],
  onboarding: [
    'KYC checks pending.', 'Outstanding shareholder paperwork. Awaiting signature.',
    'Signed the application.', 'Application forwarded.', 'Unsigned application.', 'Proof of address outstanding.',
  ],
  payment: [
    'First payment delayed.', 'Account activated.', 'Next EUR supplier payment in February.',
    'First trade still unconfirmed.', 'Settlement failed.', 'Account opening confirmed.',
  ],
  pricing: [
    'Happy with bank but buying €500k in February. Would consider a comparison.',
    'Asked for a quote.', 'Agreed to compare next trade.', 'Wants to discuss pricing before locking Q1 cover.',
    'Asked for a rate comparison.',
  ],
};
for (const [kind, cases] of Object.entries(notes)) {
  for (const note of cases) {
    assert.deepEqual(buyerSignal(note), {kind,quote:note},note);
  }
}

for (const note of [
  '', ' \n', null, undefined, 'No answer.', 'No reply to the email.', 'Left voicemail.',
  'Happy with their bank.', 'Trading in foreign currencies.', 'Buyer was in a meeting.',
  'Sent an introductory email yesterday.', 'Sent.', 'Draft opened.', 'No quote given.',
  'No interest confirmed.', 'No interest rate agreed.', 'No FX amount discussed.',
  'Buyer criticised the application.', 'No referral to finance.', 'Did not ask for pricing.',
  'Has not opted out.', 'Email has not bounced.', 'Includes an unsubscribe link.',
  'No evidence of a signed application.', 'No contact.', 'No calls made.', 'Click here to unsubscribe.', 'I asked for a quote.', 'Call in progress.',
  'The system handles payments.', 'Ask him which month.', 'Out of office until 12 February.', 'No more invoices this week.',
]) assert.equal(buyerSignal(note),null,note);

assert.equal(buyerSignal('Agreed to compare. Later requested removal.').kind,'stop');
assert.equal(buyerSignal('Meeting invite sent. Buyer chose another provider.').kind,'decline');
assert.equal(buyerSignal('Asked for a quote. Email bounced.').kind,'bounce');
assert.equal(buyerSignal('Interested in a comparison. Asked to wait until next quarter.').kind,'wait');
assert.equal(buyerSignal('Signed application. First payment delayed.').kind,'payment');
const note = 'A long note. '.repeat(40)+'\nEarlier request for a quote. DON’T CALL AGAIN.\n'+'Other details. '.repeat(40);
const hit = buyerSignal(note);
assert.equal(hit.kind,'stop');
assert.ok(note.includes(hit.quote) && hit.quote.includes('DON’T CALL AGAIN') && hit.quote.length<=180);
assert.deepEqual(hit,buyerSignal(note));
console.log('Buyer signal checks passed');
