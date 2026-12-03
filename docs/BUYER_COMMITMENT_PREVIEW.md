# Buyer commitment preview

Open **Buyer commitments** in Focus Mode or **Preview buyer commitments** in Opportunities. The PR deployment also accepts these paths.

| Path | Opens |
| --- | --- |
| `/?preview=commitments&demo=1` | A fictional workspace, with both views available before sign-in |
| `/?preview=commitments&view=focus` | The signed-in account’s saved workspace and the highest-ranked proposal |
| `/?preview=commitments&view=opportunities` | The same proposals for recorded open opportunities |
| `/?preview=commitments&source=backup` | A SalesOS JSON backup read in memory in this tab |

The preview shows the saved task alongside each proposal. Open **Source reference** to locate the supporting entry. Call evidence is the seller’s recorded wording. Buyer timing, the seller’s reminder and protected appointments have separate fields. A future window, waiting buyer, expired clearance or disputed appointment has an explicit status. Filters and Best Leads operate on the same ranked results in both views.

For cloud access, choose **Email sign-in link** with your existing SalesOS email. Copy the link from that email into the **Sign-in link or code** field on the preview. Completing sign-in in the same tab keeps the workspace read-only even if the account’s normal email redirect points to production. The two public client settings for this PR are scoped to its branch and consumed only in the read-only build.

## From call to recommendation

1. The call dialog passes the outcome to `App`. Its normal save runs `core.logCall`, which logs the activity, completes the dial and handles retries, appointments and generic progression. A positive response or booked meeting also goes through `captureCallOpportunity`. Edits to the call and its follow-up note are recorded through `saveActivityDetails`.
2. The existing Opportunities board uses `opportunityEvidence` and the next pending task for the company. Normal Focus Mode applies its legacy or Intelligence selector, the selected work queue, timing and contact rules. A generic saved task can therefore outlive a more specific request in a note.
3. The preview reads the saved snapshot once. A pure selector replays the evidence in order and links actual outcomes to their source tasks. The assertion made by an edited sentence takes effect at the edit date. Relative buyer windows retain the date of the original conversation. Mirror entries, fulfilled actions and superseded requests are reconciled in memory.
4. Both preview views consume this ranked list. Opportunities also applies the existing open-opportunity membership rules. The comparison column uses the same pending-task ordering as the existing Opportunities board. A referral supplies a contact to verify. An opportunity still requires recorded interest or other evidence accepted by the existing board.

## Decisions to inspect

- A recap, requested callback, seller email about paperwork and buyer-owned signature can coexist. A callback attempt linked to its original task fulfils that attempt. Any suggested retry belongs to the seller.
- A later channel change supersedes conflicting discretionary work for that person. A protected appointment stays visible for reconciliation. A reported sent email follows the referred recipient’s existing thread. An uncertain delivery across multiple requests calls for review.
- Waiting for a comparable trade, requesting a price, receiving a Lumon quote, sending a dealing instruction and Lumon accepting that instruction have distinct outputs. An incomplete live request displays missing pricing fields. Outstanding signature, signed documents, completed registration and an open account are also distinct.
- Best Leads preserves due commitments, booked meetings and price requests. Routine cold calls use the existing commercial policy. Reviewed below-£1m prospects are excluded from routine cold calling unless manually overridden. An unassessed first dial remains ordinary discovery with unknown annual FX. CRM restrictions, suppression, contact routes, research holds and Small Business still apply.
- A recorded stop-calling preference follows the contact through retries and re-imports using saved identity, individual email or mobile. A shared switchboard alone cannot transfer the restriction to a colleague.

The read-only entry point uses the authenticated workspace **load** operation. It runs separately from autosave, reserve replenishment, task creation, stage transitions, XP and outreach. The fictional sample and backup preview run entirely in memory. Refresh the cloud preview to pick up later saved work. Free-text interpretation uses explicit language rules. Verify unclear ownership, dates and wording against the source before taking action.

## Reproduction

Run `npm ci`, `npm run test:buyer-commitments`, `npm test`, `npm run build` and `npm run test:browser`. The browser suite uses its isolated Auth/Postgres environment.

The public fixtures are invented. F01–F10 exercise two promises, a conditional comparison becoming a live price request, signing plus a separately confirmed callback, an already-sent referral email, an inbound callback, a revised window, a revised channel, approximate nurture timing, an email followed by buyer review, and a contact-level phone restriction. Controls cover a booked meeting below the threshold, a callback already attempted, and a genuine first cold call. Additional checks cover edits, multiple promises, ambiguous delivery and repeat evaluation.

The private audit replays and the separate fresh-call evaluation are reported as aggregate results in the PR. Identifying notes and screenshots from the live account stay outside the repository.
