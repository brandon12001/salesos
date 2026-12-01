# SalesOS — instructions for Codex

**Read this file first, then `docs/CODEX_STATUS_2026-11-17.md`, `docs/PRODUCT_SPEC.md`, `docs/ENGINE_RULES.md`, `docs/ENGINEERING_HANDOFF.md` and `docs/ACCEPTANCE_TESTS.md` before changing functionality.** This is the source repository for a one-person, browser-only FX sales execution app, not a generic CRM starter project.

## Non-negotiable product vision

The priority order is: **(1) move viable prospects towards becoming customers; (2) increase meaningful sales activity and consistency; (3) improve organisation, eliminate missed follow-ups.** Every task should answer: who, why now, what is known, what to achieve, and what counts as meaningful progress. The default experience is one actionable task at a time in distraction-free Focus Mode, not a busy CRM dashboard.

## Standing release authorisation — 23 November 2026

The user explicitly instructed: **“auto deploy from now on dont ask me as it's not needed”.** Routine SalesOS development releases are authorised: after the requested change is complete, tested and reviewable, commit/push, merge and deploy automatically without another release confirmation. This supersedes older per-release approval/draft-only notes in this repository. Keep PRs and exact test/deployment results for traceability.

Preserve production workspace/history, take a recoverable backup before a release, verify the intended repository/team/project/commit, and check deployment success before releasing a dependent client. Existing constraints on destructive changes, production-data testing, paid services and forbidden integrations remain. Stop and report a failed deployment or migration; do not reset or replace the workspace as recovery. Signed-in production tests remain separate from isolated fictional-data tests; the user previously chose to verify live sign-in manually.

## Historical first engineering task — already addressed in CI; see current handoff

1. Inspect the existing source and run `npm install`, `npm run build`, and `npm test` inside your own **cloud** development environment. Fix any build/runtime failures. Do not ask the user to install software, open a terminal on their work laptop, or run a local server.
2. Two Vercel Drop deployments failed with TypeScript `TS18047` in `src/components/Settings.tsx` (`cloud` possibly `null`). The prior fixes were incomplete. This handoff has changed the remaining `cloud.auth.signOut()` callback to `cloud?.auth.signOut()` as a likely correction, **but there has not been a verified production build yet**. Don't assume this is the only error. Treat a passing real `npm run build` as the initial checkpoint.
3. Test the browser app, especially Focus Mode, contact and number handling, task flow, local persistence, sample Lusha CSV import, JSON backup/restore, and phone copy. Fix regressions while preserving business rules and existing data formats.
4. Recommend a **private** GitHub repository + Vercel deployment and later Supabase Auth/Postgres with RLS for user-scoped persistent storage; keep all work browser-accessible. Do not claim cloud storage exists just because the UI is hosted. Vercel Drop uploads may create separate projects; a GitHub-connected Vercel project is the sustainable route. Obtain required access/authorisation rather than guessing credentials.
5. Report tests performed, unverified areas, and files changed. Keep changes small and well tested; make a PR or commit when repository access is available.

## Technology and current layout

- React 19 + TypeScript + Vite 7. CSS in `src/styles.css`.
- `src/components/Focus.tsx`: clean default Focus screen with collapsible navigation, strong primary call action and slim bottom stats.
- `src/components/Dialogs.tsx` and `FXQuickDialog.tsx`: outcomes/readiness/discovery.
- `src/components/Prospects.tsx`, `Dashboards.tsx`, `Settings.tsx`: management screens.
- `src/lib/importer.ts`: Lusha CSV parser and merge rules.
- `src/lib/storage.ts`: browser `localStorage` + JSON v2/v3 migrations.
- `src/lib/cloud.ts`: Supabase client and manual snapshots. `src/lib/autosave.ts`, `workspaceRemote.ts`, `workspaceStore.ts` and `src/hooks/useCloudWorkspace.ts`: opt-in account autosave/outbox with revision checks. See `docs/CLOUD_AUTOSAVE.md` for activation status and verification limits.
- `public/legacy/core.js` and `src/lib/core.ts`: original tested v3 sales rules and adapter; **do not remove or rewrite wholesale until parity tests pass**.
- `src/types.ts`: current state types.
- `tests/`: existing engine and importer tests. Create more regression tests for scenario coverage.
- `reference/SalesOS_v3_1_legacy_reference.html` is a **historical visual/functional reference**, not the new app to ship. `docs/assets/focus_v3_1_reference.png` documents the intended clean execution layout.

## Hard constraints

- Work laptop: **NO local software installation**. The result must be a fully cloud-deployed web app accessible in an ordinary browser. Codex can use its own cloud environment to run Node/tests/builds.
- **NO Salesforce, Microsoft Teams or Outlook integrations** (the employer won't permit them). Do not propose these as prerequisites. Manual work: copy phone number → paste into Teams → call → log outcome; copy email subject/body → paste/send in Outlook → explicitly mark sent. LinkedIn: open profile manually, send connect/message manually, mark done. Copying or opening is NOT proof the activity occurred.
- Personal use only. No multi-tenant SaaS features, team dashboards, payment system, or commercialisation work.
- Do not store real employer-owned prospects unless approved under employer policies/licensing and an adequate privacy/security review. Use synthetic/redacted test data. Secrets/service-role keys never go to browser bundles.
- **Preserve exactly seven acquisition pipeline stages:** Prospecting → Discovery Complete → Meeting Booked → Successful Meeting → Onboarding → Account Open → First Trade.
- **Preserve eight INDEPENDENT Buyer Readiness levels:** 1 Unaware; 2 Aware; 3 Interested; 4 Problem Recognised; 5 Motivated to Change; 6 Considering Us; 7 Ready to Commit; 8 Switched. Never advance because of call/email/task counts; require evidence and human confirmation for real advancement or regression.
- **Preserve separate statuses:** Active, Negative Nurture, Disqualified, Closed Lost, Take Me Off the List. These are not readiness levels or pipeline stages. Opt-out suppresses outreach at the proper contact/company scope, including after re-import.
- **Lusha CSV imports:** Every genuinely NEW imported prospect starts at **readiness Level 1 Unaware** as a practical default assumption. Existing confirmed readiness, history, contacts, statuses and opt-outs MUST NOT reset on duplicates.
- Protect existing promised callbacks and commitments when sequences, stages and readiness change; avoid duplicate generated tasks and duplicate milestone XP.

## Approved Salesforce navigation exception — 18 November 2026

The user confirmed Salesforce **Leads**, and explicitly approved opening the existing Lightning New Lead form via a prefilled URL. This is the only exception to the no-integration rule: no Salesforce API, automated save, credential access or record submission. Use the confirmed organisation/record type and documented seven-field mapping; do not invent custom field API names. Status stays per SalesOS contact and Added always requires explicit user confirmation. Preserve ownership holds, suppression and manual copy fallbacks. See `docs/SALESFORCE_CONTACTS.md`; PR #6 remains draft-only until new merge/deploy approval.

## Approved manual Word mail merge — 27 November 2026

The user confirmed existing desktop Word/classic Outlook and requested a prepared mail-merge document plus recipient file for daily email tasks. File export and explicit selected-row sent confirmation are authorised. This does not authorise Outlook/Graph APIs, mailbox access, automatic sending, macros/VBA, new paid AI or software installation on the work laptop. Preserve individual promised/timed/warm follow-ups; downloading or preparing is never outreach. See `docs/DAILY_EMAIL_MERGE.md`. The user subsequently clarified that routine drafts must be ready to send without daily rewriting: default to versioned, checked factual templates with safe personalisation; keep custom wording optional and never rewrite a previously prepared/exported pack.

## Current lead intake decision — research outside SalesOS

The user has explicitly chosen to score prospects in ChatGPT and upload an enriched contact CSV, rather than paying for in-app AI/company research. New CSV companies enter a ranked **lead reserve** with no automatic outreach tasks by default. A distinct Opportunity Score (0–100, dated and evidenced) ranks reserve activation and is **not** Buyer Readiness, FX revenue, pipeline stage or guaranteed suitability. Users can activate scored prospects in batches; optional auto-replenishment is OFF by default and must respect limits, commitments, opt-outs and CRM clearance. Salesforce integration remains forbidden, so a recent **manually recorded Salesforce ownership/activity check** is required before any reserve activation. Keep existing prospect history, stages, readiness and suppression on reimport. See `docs/SCORED_RESERVE.md` and `tests/test_reserve.cjs`. Salesforce-owned duplicates stay banked in a dedicated **Dupe Queue**. Three calendar months after the last *known qualifying* Salesforce activity is a prompt to review and request reassignment, never automatic ownership. Unknown activity dates must remain unknown, and a held company can only be released after a logged request and approved decision.

## Product management rule

### Country evidence for commercial prospecting

Accept sourced overseas offices, subsidiaries, suppliers, manufacturers, customer markets, recruitment assignments, distributors, historical activity, announced plans and related group operations. Record the relationship, named evidence entity, evidence strength, review date and source. Identify historical dates and distinguish a source finding from a commercial hypothesis. A named group or trading brand can be the subject while its contracting entity is unknown. Financial accounts and confirmed FX belong only to the entity supported by their evidence. Country enrichment is independent of Focus eligibility, CRM restrictions, outcomes and FX qualification. See [company enrichment](docs/COMPANY_CLARITY_ENRICHMENT.md).

### Call wording must reflect recorded conversations — 30 November 2026

The user clarified that generic “Follow-up call” wrongly implies previous conversation. Use read-only presentation of generic pending calls: First call attempt; Retry call — not yet spoken; Continue conversation only for a recorded conversation with the named contact. Completed/recent/history views must not resurrect the generic title: show the task's recorded call outcome, or a neutral completed-task label when the call evidence is missing. Show uncertain attribution explicitly. Keep promises/requested-callback retries and specific buyer objectives distinct. Display spoken/not-spoken status independently of all seven pipeline stages and eight readiness levels. Do not rewrite stored task titles, schedules, history, qualification or call accounting just to change UI wording. See [conversation history](docs/CONVERSATION_HISTORY.md).

### Approved manual commercial suitability — 30 November 2026

The user requested a manual Small Business queue, named existing-record assignments/exceptions, seven research holds and five qualification priorities. The user clarified: **“the filter is meant to filter out obvious tiny companies not all of them”.** Normal cold-call Focus therefore admits unassessed companies for discovery; it excludes explicit Small Business placements, reviewed Below £1m FX assessments, research holds and manual exclusions. This supersedes the earlier Confirmed/Likely-only whitelist. Unknown turnover or FX volume is not a blocking reason, not a small-company classification and not proof of £1m+ FX. Preserve all existing channel, cadence, ownership and suppression checks. Do not infer annual FX from turnover/assets/headcount or automatically mark unknown companies small. Preserve genuine opportunities, existing confirmed FX qualification, meetings, promised callbacks, active conversations, all original tasks/history and CRM/opt-out restrictions. See [commercial suitability](docs/COMMERCIAL_SUITABILITY.md). Actual rollout assignments belong in private, revision-guarded metadata preparation, not committed production fixtures. No financial screening automation or new integration is authorised.

### Approved active call supply — 30 November 2026

The user explicitly authorised: "get call tasks from those queues when short on prospects". Cold Call Mode may now prepare bounded supplemental calls from suitable due routine outreach on existing active prospects, including safe cloud adoption/reload and saved actions. This supersedes prior no-generation-on-screen-visit notes for this specific active-call preparation only. It does not authorise reserve activation, changed clearance, fabricated outreach or altered promises. Preserve the pending source email/LinkedIn work, same-contact cadence, history and dial accounting. See [active call supply](docs/ACTIVE_CALL_SUPPLY.md). Unknown turnover remains acceptable for prospecting; £3m–£30m is a preference and FX authority is a discovery-call question, not a prerequisite to call.

Do NOT implement many new features at once. First: verified build and correct current workflows; second: trustworthy cloud storage/migration when authorised; third: tighten any missing requirements from the spec. Preserve minimal/no-admin No Answer path; show detailed FX discovery only when a decision-maker engages. Functionality must remain usable across an entire calling day.

## Approved strict Lusha API sourcing — 27 November 2026

The user explicitly requested good company discovery and Lusha contacts restricted to MD/CEO/CFO/Finance Director/Head of Finance. This supersedes the older research-outside-SalesOS decision for this bounded integration. Use only the existing account entitlement; no upgrades, new paid service or third-party waterfall. Keep LUSHA_API_KEY server-only. Recheck exact approved titles, UK company identity, current provider data, DNC, suppression and invalid numbers before saving. Preserve existing contacts/history and manual CRM clearance/activation. No unattended loop is enabled. See [strict sourcing rules](docs/STRICT_LUSHA_SOURCING.md).
