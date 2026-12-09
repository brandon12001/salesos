# Prepared Outlook drafts

SalesOS opens a `mailto:` compose link through the user's configured mail application. The existing desktop work Outlook setup supplies the sender account and signature. SalesOS fills the contact's email address, subject, message and the private Bcc preference; it does not connect to a mailbox, choose a From account or send email. Opening/copying a draft leaves the workspace unchanged. The user sends in Outlook and explicitly confirms **I sent it** in SalesOS.

After **No answer**, the draft remains bound to the actual call's contact even after Focus advances. Consent, usable email, ownership clearance, contact activity, protected promises, previous sends and existing prepared mail-merge work remain eligibility gates. A newer conversation invalidates previously prepared warm copy until it is reviewed again.

## Private saved copy

Compatible metadata remains under `meta.outlookEmail` with `version: 1` and `bcc`. Company entries use `companies[leadId]`; conversation-specific entries use `contacts[contactId]` with the matching `leadId`. Both store `subject`, `body` and an `evidence` key produced by `evidenceKey` in `src/lib/outlookDraft.ts`.

- Company evidence covers company name, business description, sector and standardised industry.
- Contact evidence covers the latest attributed conversation's ID, outcome, notes and follow-up notes. Existing contact `hold` and `from` restrictions still apply.
- A contact entry with a matching `leadId` and `hold: true` blocks both cold and warm drafts, even without wording or an evidence key. Optional `holdReason` explains the block in the draft panel. A future `from` date also prevents early email. These contact restrictions do not change tasks or history, and cannot be bypassed by stale conversation evidence.
- `body` contains the ordinary message, without a greeting or signature and without claiming a call has just happened.
- Optional `missedCallBody` contains a complete alternative message for a recent unanswered call, also without greeting or signature. It is selected only for a real **No answer** source in the preceding 30 minutes. Email tasks and later returns use `body`. Invalid optional copy falls back to the valid ordinary message.

SalesOS adds the checked contact greeting and ends the message with exactly **Kind regards,**. The sender's name and company remain part of the configured Outlook signature. Private recipient addresses, Bcc values, live research and drafts must remain outside repository fixtures.

## Validation and limits

`tests/test_outlook_draft.cjs` covers mailto encoding, private Bcc, manual confirmation, eligibility restrictions, stale evidence, ordinary versus recent-call wording and signature ownership. `tests/browser/outlook_draft.cjs` checks the visible one-click action, actual recipient across queue advance, bespoke message, encoded fields, reload/dismissal and explicit confirmation using fictional records; its native handoff is intercepted so no mailbox is opened.

These checks establish SalesOS's generated link and state changes. The operating system's default app, actual Outlook From account and automatic signature insertion remain properties of the user's work Outlook setup.
