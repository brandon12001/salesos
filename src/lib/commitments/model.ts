import type {Task} from '../../types';

export const filters = ['All actions', 'Callbacks', 'Requested emails', 'Quote requests', 'Onboarding', 'Meetings', 'Cold prospecting'] as const;
export type Filter = typeof filters[number];
export type Channel = 'Phone' | 'Email' | 'Meeting' | 'Internal' | 'Dealing' | 'Registration' | 'Unspecified';
export type Owner = 'You' | 'Buyer' | 'Lumon';
type ActionSpec = {title: string; filter: Filter; owner: Owner; channel: Channel};
export const actions = {
  callback: {title: 'Make the requested callback', filter: 'Callbacks', owner: 'You', channel: 'Phone'},
  buyerCall: {title: 'Wait for the buyer to call back', filter: 'Callbacks', owner: 'Buyer', channel: 'Phone'},
  retry: {title: 'Review the attempted callback', filter: 'Callbacks', owner: 'You', channel: 'Internal'},
  email: {title: 'Send the requested email', filter: 'Requested emails', owner: 'You', channel: 'Email'},
  recap: {title: 'Send the promised recap', filter: 'Requested emails', owner: 'You', channel: 'Email'},
  thread: {title: 'Check the existing email thread for a reply', filter: 'Requested emails', owner: 'You', channel: 'Internal'},
  text: {title: 'Check the requested text route', filter: 'All actions', owner: 'You', channel: 'Internal'},
  buyerReview: {title: 'Wait for the buyer’s review', filter: 'All actions', owner: 'Buyer', channel: 'Unspecified'},
  customerCheck: {title: 'Check existing customer status and account ownership', filter: 'All actions', owner: 'You', channel: 'Internal'},
  referral: {title: 'Verify the referred contact and permitted route', filter: 'All actions', owner: 'You', channel: 'Internal'},
  tradeWindow: {title: 'Wait for the next trade to compare', filter: 'Quote requests', owner: 'Buyer', channel: 'Unspecified'},
  price: {title: 'Respond to the price request', filter: 'Quote requests', owner: 'Lumon', channel: 'Dealing'},
  issued: {title: 'Await the buyer’s dealing instruction', filter: 'Quote requests', owner: 'Buyer', channel: 'Dealing'},
  instructed: {title: 'Confirm acceptance of the dealing instruction', filter: 'Quote requests', owner: 'Lumon', channel: 'Dealing'},
  booked: {title: 'Trade booking recorded', filter: 'Quote requests', owner: 'Lumon', channel: 'Dealing'},
  signature: {title: 'Wait for the outstanding signature', filter: 'Onboarding', owner: 'Buyer', channel: 'Registration'},
  signed: {title: 'Confirm registration after signature', filter: 'Onboarding', owner: 'Lumon', channel: 'Registration'},
  registered: {title: 'Confirm that the account has opened', filter: 'Onboarding', owner: 'Lumon', channel: 'Registration'},
  opened: {title: 'Account opening recorded', filter: 'Onboarding', owner: 'Lumon', channel: 'Registration'},
  meeting: {title: 'Attend the booked meeting', filter: 'Meetings', owner: 'You', channel: 'Meeting'},
  buyerInfo: {title: 'Wait for the buyer to send the details', filter: 'All actions', owner: 'Buyer', channel: 'Unspecified'},
  cold: {title: 'Make the first cold call', filter: 'Cold prospecting', owner: 'You', channel: 'Phone'},
  coldRetry: {title: 'Retry cold prospecting', filter: 'Cold prospecting', owner: 'You', channel: 'Phone'},
  appointmentReview: {title: 'Reconcile the protected appointment', filter: 'Callbacks', owner: 'You', channel: 'Internal'},
  review: {title: 'Review the recorded next step', filter: 'All actions', owner: 'You', channel: 'Internal'},
} as const satisfies Record<string, ActionSpec>;

export type Kind = keyof typeof actions;
export type Signal = Kind | 'stopCalls' | 'emailInstead' | 'reminder' | 'cancelCall' | 'received' | 'decline';
export type Evidence = {words: string; at: string; source: string; id: string; editedAt?: string};
export type Timing = {label: string; start?: string; end?: string; time?: string};
export type Recipient = {id: string | null; name: string};
export type Observation = {kind: Signal; recipient: Recipient; evidence: Evidence; window?: Timing; topic?: string; replaces?: boolean; author?: string};
export type Proposal = {
  key: string; leadId: string; company: string; kind: Kind; title: string; filter: Filter;
  owner: Owner; madeBy: string; recipient: string; contact: Recipient; channel: Channel;
  buyerWindow?: Timing; review?: Timing; appointment?: Task; current?: Task;
  quote?: {direction: string; amount: string; valueDate: string}; evidence: Evidence[]; conflict?: string; restriction?: string; issue?: string;
  opportunity: boolean; best: boolean; rank: number;
  status: 'Due' | 'Upcoming' | 'Waiting' | 'Review due' | 'Review' | 'Blocked' | 'Recorded';
};
export const normalized = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
