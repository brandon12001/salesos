# Buyer commitments, contact review and conversion

## Daily use

* Start in Opportunity Recovery. Check overdue commitments, deal work, missing dated next steps and cases where the buyer was going to reply. The wording is a prompt to verify the underlying record. An inbound promise is a reason to check for a reply before calling.
* Focus shows one eligible task at a time. Expand the paused list below the card to inspect a specific company. A hold leaves the task and original date visible. It cannot count as a completed touch.
* In Prospects or Core 500, review company warnings separately from individual people. Confirm a person's FX responsibility only with a source. Returning it to unknown also requires a note. A title or public register match can suggest a person to check, never prove authority. The record of a channel does not prove permission to use it.
* Core 500 → Conversion compares companies by industry, first logged channel and the next logged channel within seven days of an unanswered opening call. Use a complete 14, 30 or 90 day observation period. Recent cohorts are reported separately.

## How decisions work

1. Apply the existing channel, timing, commercial, status, ownership, suppression and task checks. Check Daily Research and recorded buyer instructions before offering outreach. Cloud outreach waits while the research feed loads or if it fails. Local workspaces have no cloud feed. For an identity mismatch, review the matching source. A missing research row is an evidence gap.
2. Only the affected contact pauses for a person warning. Company warnings apply to everyone. A verified review is specific to the person, company and source finding. It expires after 30 calendar days or when that evidence changes. Serious warnings about death, dissolution or a contact prohibition need source correction. No review clears an opt-out, ownership restriction or invalid method.
3. A bounced email can coexist with a later buying window. A later conversation with a colleague cannot clear another person's refusal. Date conflicts, requests to wait and ambiguous callback direction need review. The note recogniser uses a limited set of English phrases. It does not infer a commitment from a sent message or import, create a task or change a pipeline stage. Record explicit dates and outcomes manually.
4. Protected work stays ahead of routine work. Due deal progression and buyer actions take priority among eligible tasks. Fixed times, chosen filters, promises and Friday's own ordering are preserved. A paused promise remains available for internal review.
5. Company ranking uses FX evidence, dated source checks and actual conversations within the existing tiers. Three unanswered calls to the same person in 30 days lower the priority of another routine call. A different channel can move up only if already due and permitted. For timing, each company contributes its first routine call over 90 days. A small adjustment needs at least 20 companies on each side and a gap of at least ten percentage points. This is observational.
6. Conversion counts each eligible company once per milestone. A booked meeting can still need acceptance. First trade requires recorded evidence. Annual potential uses confirmed recurring flows and supplied assumptions. Realised revenue and commission remain unknown without settlement data. Small groups have counts without recommendations.

## Storage and checks

The daily research source remains read-only. Explicit user decisions add notes under `meta.outreachReviews` and a confirmed owner updates the contact's existing `roleStatus`. Viewing, ranking, preparing and opening drafts do not count as sent, advance readiness or add XP. If a batch becomes stale, stop using earlier downloads. The application cannot recall exported files or unsent drafts already in another application.

No new schema, external integration, paid API or scheduled job is required for this change. The cloud deployment uses the existing `db/003_daily_research.sql` table. The disposable browser stack applies it after the workspace schema.

Run `npm test`, `npm run build` and `npm run test:browser` with fictional fixtures. The browser suite uses disposable local services. The outreach scenario checks scoped warnings, persisted review evidence, explicit authority and an immediate renewed hold for changed findings. A release rollback can redeploy the previous application build without replacing the workspace. Older clients lack the new guards.
