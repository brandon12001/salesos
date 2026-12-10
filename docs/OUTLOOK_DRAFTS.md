# Prepared Outlook emails

An actionable call or callback can show its selected contact's prepared email in Focus. After a genuine No Answer outcome, the existing follow-up panel stays tied to the person just called while Focus moves on. Opening a draft or reviewing its research creates no call, email activity, task completion or XP. The existing explicit sent confirmation remains necessary after sending in Outlook.

In Focus Mode and Friday Mode, **Log no answer + open email** sits next to **No answer**. It records the missed call and immediately opens its draft for review in Outlook. It requires an eligible draft and a configured Bcc. **No answer** and the N shortcut only record the call. The missed-call panel still offers **Open in Outlook** and **I sent it**.

The button uses a standard `mailto:` link with separately encoded recipient, Bcc, subject and CRLF body. The user's default mail handler must be Outlook, and the work account and signature are selected in Outlook. SalesOS does not access the mailbox or force a From account. It appends only `Kind regards,`; it does not append the mail-merge sender's name or a second company signature. Native Outlook launch and signature behaviour remain dependent on the user's mail-handler settings.

## Private prepared copy

Prepared research belongs in account-scoped `meta.outlookEmail` version 1, not in repository fixtures. Existing company and conversation evidence keys remain unchanged. Both company and contact entries support:

- `subject` and `body`: the normal paragraphs, without greeting or sign-off.
- Optional `missedCallBody`: alternative paragraphs used only for an actual same-day No Answer source. A pending call and an ordinary email task always use `body`.
- Optional `sources: [{url, title, fact?}]` and `researchNote`: review-only support, never appended to the outbound email. Only HTTP(S) research links are displayed.

Contact entries continue to require `leadId` and `evidence`. An evidence-matched contact `hold: true` or future `from` date blocks the draft even when there is no prior conversation; it cannot fall back to company wording. This allows researched recipient problems to block email preparation without changing phone tasks, suppression or the company's sales status. Unknown recipients are never invented or substituted.

Current contact eligibility, source timing, commercial restrictions, future promises/snoozes, pending mail-merge recipients and previous-send checks remain in force. A source or recipient change invalidates an open draft before launch/confirmation. Research or conversation changes invalidate the matching prepared wording through its existing evidence key. No schema, cloud sync contract or external integration changes are required.

## Verification

The Outlook unit suite covers pre-call versus actual missed-call copy, the exact close, URI field round trips, injection rejection, researched cold-contact holds, source links, same-contact routing, stale evidence, opt-outs, promises and one-time sent confirmation. The fictional browser suite exercises both simultaneous draft panels, read-only opening, recipient binding through queue changes, reload and manual sent confirmation. Browser checks intercept native handoff and do not involve a real mailbox or prove Outlook launched on the user's computer.
