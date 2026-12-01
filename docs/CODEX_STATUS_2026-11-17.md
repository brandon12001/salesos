# Current update — 1 December 2026: completed call review titles

PR #46 is released at `b2bfd26928b5d7b9d5dfa8eb534aeb9307d6c338`, READY `dpl_DSmM2vbfZLp7RwcbnU9vfeNVnaK1`, with the expected canonical asset. The user still sees generic “Follow-up call” on a contact with unanswered attempts. A narrow read of their supplied example found only two No Answer outcomes; the viewed retry is now completed. The previous formatter deliberately returned saved titles for all non-pending tasks, so visiting completed work reintroduced the misleading wording. No production record was modified during diagnosis.

Branch `fix/review-call-labels`, worktree `/workspace/salesos-call-review-labels`: format generic completed calls from their own recorded outcome (e.g. Recorded call — No answer), including recent navigation and activity-history visits. A later conversation cannot change an earlier call's outcome; missing evidence gets a neutral completed-task label. Preserve custom objectives, all stored tasks/activity/notes, callbacks and pending first/retry/continuation rules. No migration, production data update, eligibility or engine change. Fictional regressions cover real No Answer logging followed by history/recent navigation and reload, plus exact stored-state preservation. Run install/build/all suites/full browser and final-head CI, then release automatically under standing authorisation and verify exact production tree/commit/alias/assets. Prior immutable deployment and recoverable Git bundle are retained privately.

---

# Previous update — 30 November 2026: truthful call titles

PR #45 is released at `8889d0be90c9921777cc0e43c1127832825631af`, production READY `dpl_7RWx7TRYtbRmn5b2rKjT3cpnD7qe`; canonical alias, served core exclusion rule and frontend guidance verified. Build, all 33 suites and full local/GitHub fictional browser checks passed. Unknown FX is callable; explicit Small Business/below-FX/holds remain filtered with existing warm/promise exceptions. No production data writes, migration or draft assessments were applied. Historical whitelist instructions below remain superseded by the user's correction in AGENTS.md.

The user now reports that “Follow-up call” implies previous conversation even when the badge correctly says No conversation logged / one logged call. Branch `fix/call-conversation-labels`, worktree `/workspace/salesos-call-labels`. See [conversation history](CONVERSATION_HISTORY.md). Rename generic pending call displays using saved outcomes for the actual contact: First call attempt; Retry call — not yet spoken; Continue conversation only for recorded conversations. Keep unknown attribution, colleagues, explicit promised callbacks, requested-callback retries and specific buyer objectives distinct. Show status across task lists and pipeline stages without inferring engagement from stage/readiness. Preserve every stored title, ID, date, activity and execution rule; no core engine, schema, live workspace write or bulk task rename is required.

Run install/build/all 33 suites and targeted/full isolated Auth/Postgres browser and final-head CI. Verify prior short-screen/dock safeguards, generic legacy retries, true prior conversation followed by No Answer, first attempt, colleague/unknown attribution, explicit promises, all seven stages and unchanged state from display/navigation/copy. Retain previous immutable deployment/recoverable Git bundle and existing private recovery copies; no fresh full production export is required. Release automatically under standing authorisation after checks, verifying matching merge tree, project/team/READY/canonical served frontend. Live production account sign-in remains the user's separate check.

---

# Current update — 30 November 2026: commercial filter correction

PR #44 is released at `e90205f762b86736ee6094edb4ac73d1f7f3474b`, READY `dpl_CXgaRRUsY6KksbPJJWxfUN4WVMEp`; canonical alias and served history-display assets verified. Build, all 33 suites and complete local/GitHub fictional browser checks passed. No production workspace writes or migration occurred.

The user reported an empty cold-call queue and clarified: **“the filter is meant to filter out obvious tiny companies not all of them”.** This explicitly supersedes the earlier Confirmed/Likely-only eligibility requirement in PR #43 and historical notes below. A SELECT-only audit found revision 450 with 114 due saved cold-call tasks, all assessments unknown, and 14 warm call tasks scheduled for later. None of those tasks had been deleted. Two draft evidence assessments were prepared privately, validated against fictional records and never applied; they are no longer prerequisites to restore calling. Do not bulk mark unknown prospects Likely just to fill Focus.

Branch `fix/commercial-exclusion-filter`, worktree `/workspace/salesos-suitability-correction`. Unknown FX remains callable, while explicit Small Business placements, reviewed Below £1m FX, research holds and reasoned manual exclusions remain outside normal cold outreach. Preserve promised callbacks/meetings, genuine opportunities and active conversations; preserve all existing ownership, suppression, cadence and contact restrictions. Confirmed/Likely are evidence labels rather than mandatory admission. Keep current field formats, classifications, real records and auto-replenishment OFF; no data migration or SQL update is needed. See [commercial suitability](COMMERCIAL_SUITABILITY.md).

Run install/build/all 33 suites and targeted/full isolated real Auth/Postgres browser plus final-head CI. Tests must admit unknown companies in all three engines, allow actual No Answer without fabricated qualification, retain excluded/warm/promise cases, and verify optional reserve and supplemental call supply without bypassing opt-outs/holds. Standing automatic release remains authorised; retain previous code deployment/recoverable Git bundle and existing private backups, verify exact merge tree/team/project/READY/canonical served core. No signed-in production test records, fresh full contact export or real workspace write is required for this compatible client correction.

---

# Current update — 30 November 2026: conversation status and previous-call context

PR #43 is released at `657ecfe4df5bcf97a4763b795fb5857ff620956f`, production READY `dpl_ABh6McWNpwvpowMpCHRviKhpwnTS`. Build, all 32 suites and full isolated/local plus final-head GitHub browser checks passed. The authorised guarded metadata rollout completed revision 443 → 444: 17 Small Business placements (one genuine opportunity preserved), seven holds and five qualification priorities; all 37 names matched. Original leads/tasks/activities, unrelated metadata/settings, exception records and automatic replenishment OFF were verified intact. Scoped recoverable metadata backups and per-company results are private under `/workspace/work/private-commercial-rollout-2026-11-30`. Historical PR #43 planning below is superseded.

The user now requests obvious spoken-versus-not-spoken status and previous notes on follow-up calls. Branch `improve/contact-conversation-status`, worktree `/workspace/salesos-contact-history`. See [conversation history rules](CONVERSATION_HISTORY.md). The display reads existing saved outcomes only, distinguishes named/other/unknown contacts, retains earlier conversation notes after unanswered retries, and states when notes are missing. Phone copy and outcomes stay in the pinned dock. No production data write/migration or eligibility change is required. Never fabricate notes or infer engagement from a follow-up title. A narrow SELECT of the user-named example found a prior unanswered attempt with blank notes; those facts were explained without exporting the workspace or committing real records.

Run install/build/all 33 suites and targeted/full fictional browser checks, then final-head CI before the standing-authorised release. Preserve the existing private recoverable snapshots and immutable prior deployment as rollback; this read-only client needs no new contact/activity export. Verify the intended repository/project/team/commit, READY production and canonical alias. Live sign-in remains the user's manual check; production records must never serve as test fixtures.

---

# Current update — 30 November 2026: manual Small Business and commercial FX suitability

PR #42 is released through `9c1f4ce942fc313146b89966f5c398b09b4a823b`, production READY `dpl_CE7H2LQaX3SMjogAy7apvLbrKc7h`. Build, 31 suites and full fictional local/GitHub browser checks passed; the user confirmed access. Main account-cache quota now falls back to synchronous lossless compression; recovery snapshots retain IndexedDB fallback. Never clear storage as recovery.

The current request adds manual Small Business segregation and independent annual FX suitability, with real named assignments, seven exceptions, seven research holds and five qualification priorities. Worktree `/workspace/salesos-commercial`, branch `feat/commercial-suitability`. See [design and rules](COMMERCIAL_SUITABILITY.md). All 37 requested names matched unique existing records in a narrow metadata audit. A requested Small Business target already has genuine opportunity evidence; preserve it rather than demote it. Some others have past conversations; Small Business placement must retain protected/warm work. Real names/IDs/research remain private. A matching-name public legal entity for the reported liquidation has an official insolvency record; the link to the current trading brand still needs verification, so retain the requested research hold rather than overwrite the prospect's legal identity.

Commercial metadata stores source/evidence/date/reporting date/reason, holds, qualification priority and manual override independently of discovery and queues. No financial indicator becomes automatic FX volume. Enable the explicit suitability gate only in the authorised production metadata rollout after compatible client deployment. Existing metadata-only placements must not cancel already-prepared call tasks or source emails. Run install/build/all 32 suites and full isolated browser/final-head CI; standing automatic deployment remains authorised. Verify a current recoverable backup before changing records and use a revision/fingerprint guard, preserving every original lead/task/activity and unrelated setting/metadata field. The workspace advanced to revision 442 with new user activity after the old revision-427 snapshot: that old snapshot alone is no longer sufficient for a recoverable live migration. Any fresh backup must be necessary for this actual requested migration, kept private and never printed/committed. The earlier full-export rejection concerned unnecessary duplicate exports for an unchanged preservation check, not permission to bypass privacy controls. If fresh recovery backup cannot be obtained safely, leave the reviewed rollout unapplied and explain the blocker.

Live moves should wait for a clean Saved-to-cloud/idle state to avoid interrupting an unsynced call log. Do not force-overwrite or replace the workspace. Any records that become genuine opportunities or FX-qualified before the guarded move must be skipped and reported, along with unmatched/ambiguous names. Preserve the requested exception companies. The five qualification priorities remain Insufficient evidence until reviewed FX evidence supports classification or the operator explicitly overrides; public international operations alone do not prove £1m annual exchange.

---

# Current update — 30 November 2026: main account cache quota

PR #41 is released at merge `37b31ee22aa4ee755b76642d5755fc6ea8b4b9d4`, READY `dpl_8ucjmGsu2XciQ7ve2bT9MCLA7DL5`, canonical https://salesos-up-next7.vercel.app/. Install/build/all 31 suites and local/GitHub full browser passed. Revision 427 / fingerprint `901e6b7effed84416ad237b47c659075` and counts 477 companies / 744 tasks / 1,266 activities were unchanged through release. The existing private revision-427 recoverable snapshot remains available; a fresh full production export was rejected as unnecessary contact/activity data export. Use metadata/fingerprint checks and the verified existing snapshot while it still matches; do not repeat the full-export request or route around that rejection.

The user now reports the main account-key `setItem` exceeding quota. This is distinct from `.recovery`. Work is isolated on `fix/account-cache-quota`: retain synchronous write-before-action persistence, retry real quota errors with a lossless compressed account-cache envelope, read old JSON caches and preserve standard cloud/JSON data. No async rewrite of all actions, no cleanup/deletion of user storage, no cloud overwrite or real prospect test activity. See [cloud autosave](CLOUD_AUTOSAVE.md). Run install/build/all suites and full fictional browser/final-head CI, verify matching recoverable backup and deploy under standing authorisation. Live recovery/any unsynced-activity reconciliation remains a user check. Pre-codec clients fail closed on compressed caches; never reset or clear them as a workaround.

---

# Current update — 30 November 2026: conflict recovery browser quota

PR #40 is released through `f9870f8cf48a33fc7cb877cac7c04a306d1031ab`, production READY `dpl_EYBXkBzwd2EhfRavyZpjfk3gdeQg`. The authorised task-only append advanced workspace 426 → 427, adding 81 calls to 19 existing due calls: 100 distinct callable numbers at 09:00. All 663 original tasks, 477 companies, 1,266 activities, other payload fields and research budget were preserved; automatic reserve replenishment stayed off and planner replay added zero tasks. Both final-head CI runs, build, 31 suites and full fictional browser suite passed.

The user then reported the conflict gate's `.recovery` localStorage write exceeding quota. Production SELECT confirms revision 427 and intact counts. Work is isolated on `fix/recovery-storage-quota`; see [cloud recovery](CLOUD_AUTOSAVE.md). Fix the extra snapshot's quota requirement with awaited IndexedDB fallback, keeping original outboxes, downloads, cloud CAS and replacement protections intact. Do not overwrite/reconcile production from a server copy: the unsynced browser document is available only to the user and must first be downloaded. No migration, provider calls or production fixture writes. Run install/build/all suites and isolated browser, back up current production before standing-authorised release, then verify canonical deployment and SELECT-only preservation. Live browser recovery and any reconciliation of genuine unsynced activity remain user checks.

---

# Current update — 30 November 2026: daily call supply from existing work

PR #37 is released at `d777edfae1edbd0c7dc5638e19578b3f15dc71dc`, READY `dpl_F1nKacmQ3QF9TgLR49h7iSxr7kBf`. The user starts calling at 09:00 and wants 100 actual dials. SELECT-only analysis of cloud revision 425 found 20 calls due at 09:00, one callback at 11:29, six callable reserve entries and 155 active prospects waiting on email work. The user authorised supplemental call tasks from existing queues when short. Work is isolated on `fix/active-call-supply` in `/workspace/salesos-call-supply`; see [rules](ACTIVE_CALL_SUPPLY.md).

The planner supplements existing cold outreach toward the saved dial goal, with two-working-day same-contact cadence, warm/commitment/future-call protection, suppression/clearance checks and company/number dedupe. It preserves source email/LinkedIn work and creates no activity, XP, readiness change or reserve activation. Safe cloud adoption/saved actions can prepare tasks under this new explicit authorisation. Historical no-generation-on-view instructions still govern reserve activation. New call action validation rejects stale source/permission/commitment changes. No schema or dependency.

The user also clarified that unknown turnover is acceptable, FX control is established on calls, and missing Lusha contacts should prompt screening more companies rather than treating companies as bad leads. Older audit wording about verified turnover/authority as prerequisites is superseded; current code already keeps unknown turnover eligible. Do not lower approved contact titles or fabricate clearance.

Run install/build/all 31 suites, targeted/full fictional browser and final-head CI. Follow standing automatic release with fresh private recoverable workspace/private-budget backup, exact tested merge tree and intended repo/team/project, production READY/canonical alias, and preservation checks. The current request authorises concrete preparation of new call tasks for the real calling queue after compatible client deployment. Any such preparation must append validated tasks under a fresh revision/fingerprint guard and preserve every prior lead/task/activity/settings record; it is actual requested planning, never a production test. If the user has already loaded the new client and it prepared the queue, do not add duplicates.

---

# Current update — 27 November 2026: tool-generated lead-finder audit

PR #36 is released at `e12476bef7c3ed40650987882bd1a5695453395b`. LUSHA_API_KEY was explicitly approved, stored server-only in Vercel Production and applied in READY deployment `dpl_7FVLEeA1jpvYR2a47ztX5RkRUXTW`; canonical https://salesos-up-next7.vercel.app/. Account-usage authentication and current pricing passed without contact searches. Older missing-key notes below are historical.

The user now requests ten prospects produced by the actual finder, followed by a quality audit. The audit invokes the existing SalesOS discovery, qualification and strict contact functions against live providers with a private copy of the current workspace for duplicate/suppression checks; no manually selected companies or fabricated clearance. Its first run exposed unpaced HMRC requests and a transient 503 abort. Work is isolated on `fix/hmrc-provider-reliability` in `/workspace/salesos-finder-audit`. See [provider reliability](HMRC_PROVIDER_RELIABILITY.md). No sector/title/freshness widening, migration, new infrastructure or actual outreach. Real sourcing is distinct from fictional tests; private outputs must not enter Git.

Run install/build/all 30 suites, final-head CI and isolated browser before the standing-authorised release. Back up the current workspace/private budget, verify exact tested merge tree and intended project/team, production READY/canonical alias and SELECT-only preservation. Do not claim ten call-ready leads merely because ten companies have trade evidence: turnover, owner clearance, contact data and UK FX authority must be reported separately.

---

# Current update — 27 November 2026: strict company/contact sourcing

PR #35 is released at `b5ee198e3b9b6c2da804b13235ef22f1f89ce0bc`, Vercel READY `dpl_GbBPQwRoMZbnCT6hP7WRW2S1EeNB`, canonical https://salesos-up-next7.vercel.app/. The user now requests good companies and Lusha contacts restricted to MD, CEO, CFO, FD and Head of Finance. Work is isolated on `feat/strict-lusha-intake` in `/workspace/salesos-lusha-intake`.

The connected Lusha plugin works, but Production has no LUSHA_API_KEY as last checked. The user has a pending secure setup instruction to add that variable directly in Vercel; never ask them to paste it in chat. New server sourcing is owner-bound, company-first and capped at four companies, with exact-role previews, current-profile revalidation and phone-only Lusha enrichment (no waterfall). Provider data over 180 days, DNC, invalid numbers, existing contacts and held/suppressed companies cannot enter new intake. Canonical JSONB-safe stamps, optional metadata and CSV recovery preserve history/compatibility. Research/reserve retain manual clearance and activation. No unattended loop is claimed.

Live free discovery found equipment manufacturers with real HMRC trade rejected by the prior wholesale-only SIC list, and a registry-score trap below the reserve threshold. Only 27900/28290 are added; legally matched current trade raises research fit to 65/70 after all registry checks. This never confirms FX currency/volume, turnover or buyer interest. Existing 50 unchecked/unresearched candidates are preserved. Details: [strict sourcing](STRICT_LUSHA_SOURCING.md).

Run install/build/all 29 suites, focused/full fictional browser and final-head CI. Apply standing release authorisation with a fresh private workspace/search-budget backup, exact tested/merged tree, Vercel READY/canonical alias and SELECT-only preservation. No migration or new dependency. Keep real sourcing outputs private, distinct from test fixtures, and do not alter active prospects/history while testing. Live protected sign-in remains manual.

---

# Current update — 27 November 2026: callback continuity and reserve supply

PR #34 is released at `ba582dbda8734933ecf26d1df253cac4588b6a80`, Vercel READY `dpl_FdBRpE7vfijZozbARFw8DXMsKJX8`, canonical https://salesos-up-next7.vercel.app/. The user reported missed requested callbacks reverting to cold outreach, asked for adjacent progression gaps to be closed, then reported inability to activate reserve prospects. Work is isolated on `fix/callback-retry-context` in `/workspace/salesos-callback-retry`.

Explicit callback lineage now retains the agreed context across misses and same-person number repairs; existing generic retries are recognised without rewriting production data. Suggested attempts do not become fabricated commitments or opportunity interest. Actual promises gate them; superseded retries are cleared after fresh engagement/agreements. Reserve rows and batches use consistent minimum-score checks, show actionable blockers and support a call-only view. See [callback and reserve rules](CALLBACK_RETRIES.md).

SELECT-only diagnosis of production revision 349: 175 reserve companies, 86 ownership-held; no eligible activations at minimum score 60. At 55, 12 callable companies pass the other checks (14 including email-only). These are diagnostic counts, not a recommendation to fabricate suitability. No production thresholds, clearance, prospects or activity were changed. Automatic replenishment remains OFF. The user can explicitly review/save their threshold and activate a batch after release.

No migration, new dependency, paid service or external research. Run build/all 28 suites and full fictional local browser plus final-head CI. Follow standing automatic-release authorisation with fresh private workspace/search-budget backup, exact tested/merged tree and Vercel READY/canonical alias plus SELECT-only preservation. Live-account sign-in remains manual. Preserve other worktrees/PR #12.

---

# Current update — 27 November 2026: ready-to-send routine copy

PR #33 is released at `be20cd5df562ad8680f34514abf15d5de5e9d14e`, Vercel READY `dpl_xM9un8sBf4mxk37BetkK4uwmx6d9`, canonical https://salesos-up-next7.vercel.app/. The user wants to trust routine drafts without daily editing. Work is isolated on `feat/ready-email-copy` in `/workspace/salesos-ready-email`.

The default email batch path now uses versioned checked templates with safe contact/company personalisation, conditional sector relevance and one interest CTA. No unverified transaction, savings, volume or prior-conversation claims. Ambiguous fields use neutral wording. Standard preparation regenerates copy internally, so optional custom edits do not leak; custom review/editor are collapsed and optional. Previously prepared/exported bodies remain untouched. Word/XLSX sending and explicit actual-send confirmation remain manual. See [workflow and limits](DAILY_EMAIL_MERGE.md).

No API, paid AI, dependency or migration. Run install/build/all 27 suites and full fictional local browser plus final-head CI before standing-authorised automatic release. Preserve real prospects/history/settings and the separate search-budget ledger. Fresh private workspace/budget backup, exact tested/merged tree, intended repo/project/team, production READY/canonical alias and SELECT-only preservation remain required. Native Word/Outlook send and protected live sign-in remain user-manual. Preserve other worktrees/PR #12.

---

# Current update — 27 November 2026: daily Word email batch

PR #32 is released at `99406695c68e6ad553474f1c83384a5f4a0a8cd5`, Vercel READY `dpl_J5D4c4uzTPu5iP5UUYfuexvgKpgj`, canonical https://salesos-up-next7.vercel.app/. Work is isolated on `feat/daily-email-merge` in `/workspace/salesos-email-merge` after the user confirmed desktop Word/classic Outlook and requested both a mail-merge document and recipient file.

The Email batch page previews editable short drafts and exports real DOCX/XLSX files together. Opt-in Focus grouping replaces eligible routine email suggestions with one daily summary in all engines. Promised/warm/timed emails stay individual. Export never logs outreach; explicit selected-row sent confirmation completes matching original tasks and preserves cadence/XP rules. Partial sends, unsent skips, source stamps, suppressed-recipient rejection and existing cloud conflict recovery protect state. No API send, Office automation, macro, new dependency, paid AI or schema. See [workflow and limits](DAILY_EMAIL_MERGE.md).

Run install/build/all 27 suites plus full isolated browser/final-head CI. Fresh private recoverable workspace and budget backup precedes standing-authorised release; verify intended repo/team/project, exact tested/merged tree, production READY/alias and SELECT-only preservation. All production prospects/history/settings and the separate Brave allowance (1,000 requests, stop 1 December UTC, no renewal assumption) must remain intact. Live protected sign-in and final native Word/Outlook send are manual checks. Preserve older worktrees/PR #12.

---

# Current update — 26 November 2026: neglected-opportunity review

PR #31 is released at `02929927d2e1d231b6b51c1aa88c0180864676fc`, Vercel READY `dpl_T4idQJQzHTjPwcAgxYEfssLpBhf1`, canonical https://salesos-up-next7.vercel.app/. The user approved neglected-opportunity detection. Work is isolated on `feat/opportunity-attention` in `/workspace/salesos-opportunity-attention`.

Existing Opportunities cards now show missing next actions, overdue follow-ups and seven calendar days without a recorded buyer conversation or positive response. Needs attention includes these records and puts overdue promises first. Permitted future work and promises suppress quiet warnings; closed records have no prompts and reserve/held/paused prospects get no stale outreach prompt. Date-only tasks due today are not overdue. Notes, copied details, failed dials and sent emails never reset buyer engagement. Viewing creates no activity or tasks; existing edit/eligibility and Focus priority rules remain unchanged. See [Opportunities](OPPORTUNITIES.md).

No schema, storage, dependency, API or production-data edit. Run install/build/all 26 suites and full isolated fictional browser plus final-head CI before standing-authorised release. Create a fresh private recoverable workspace backup; verify intended repo/team/project, exact tested/merged tree, production READY/canonical alias and SELECT-only preservation of records/history/settings/private search budget. Live protected production sign-in remains user-manual. Preserve older worktrees/PR #12.

---

# Current update — 25 November 2026: dedicated open Opportunities

PR #30 is released at `58082964829d9685b33428bda9e525b6fd7cc078`, Vercel READY `dpl_6oCG5WyQZKVpqyfzNNXbG7uLoKZK`, canonical https://salesos-up-next7.vercel.app/. Routine contact repair is now outside Focus; records/history remain intact. The user additionally requested an obvious all-opportunities page and conversion after positive responses. Work is isolated on `feat/open-opportunities` in `/workspace/salesos-open-opportunities`.

A dedicated page includes future/missing/blocked next actions and existing evidenced interest. Explicit interested call capture and actual meetings create opportunity evidence in the same call transaction; manual inbound responses have no fabricated outreach. Stage/readiness and XP are independent. Next-step notes and optional tasks preserve promises, ownership/contact restrictions and dedupe; stale stamps/cloud conflicts protect edits. See [scope and safeguards](OPPORTUNITIES.md).

No migration, new paid API or real prospect test mutation. Run install/build/all 26 suites, full isolated browser and final-head CI before standing-authorised release. Back up the latest production workspace privately, verify exact tested tree/production READY/canonical alias and SELECT-only preservation of prospects, history, settings and existing private budget. Preserve earlier worktrees/PR #12; live protected sign-in remains manual.

---

# Current update — 25 November 2026: keep contact repair outside Focus

Released base PR #29 is `448cbce740620a394e65158834d1eefe858a9048`. The user asked to remove “Resolve contact details” tasks from Focus for now. `fix/focus-outreach-only` in `/workspace/salesos-focus-outreach` filters routine research tasks from both Focus engines, session plans and queue counts, including already-viewed pending suggestions. Contact Resolution/Task Queue retain the original pending records. Explicit promises, callbacks and meetings remain protected. No deletion, completion, snoozing, production prospect edit, setting migration or core engine rewrite.

Run install/build/all suites and full fictional browser checks plus final-head CI. Standing automatic release applies after fresh private recoverable workspace backup and exact tested-tree/production READY/alias verification. SELECT-only preservation checks must retain all prospects, history, settings and the existing private search-budget ledger. No SQL migration is needed. Preserve previous worktrees and PR #12; live protected sign-in remains manual. Track the release PR for exact results.

---

# Current update — 25 November 2026: trade activity and search budget

Released base PR #28 is `7237dc863a4e7f645bf4c1fbeb74d5c28b6d156b`, Vercel READY `dpl_7xjmP8aZNEUeNrdokR5NWhLYr8Po`, canonical https://salesos-up-next7.vercel.app/. The user accepted better trade-frequency ranking and a search-budget guard. Work is isolated on `feat/research-budget-ranking` in `/workspace/salesos-research-budget`.

Complete bounded HMRC monthly groups add recency/recorded-month ranking only; missing coverage remains unknown, no FX volume/interest or sales progression is inferred. Paid research uses an atomic owner-bound private ledger outside workspace JSON, so concurrent sessions/imports cannot roll back allowance. Initial allowance is zero until the actual remaining Brave balance/expiry is confirmed. Free scans remain available, and no scheduler is enabled. See [behaviour, SQL and tests](RESEARCH_BUDGET_RANKING.md).

Standing release authorisation applies after install/build/all suites, full fictional browser/real-local-DB concurrency checks and final-head CI. Fresh recoverable private production backup is required. Deploy compatible client/API first, verify exact tested tree/READY/alias, then apply the reviewed additive migration and provision only the verified account at zero allowance. Stop/report failed deployment/migration without resetting data. Verify SELECT-only preservation and record exact results in the PR/receipt. Live protected sign-in remains manual. Preserve all previous prospects, activity, holds, promises and earlier worktrees/PR #12.

---

# Current update — 25 November 2026: HMRC-first goods qualification

Released base is PR #27 at `32ae1df7220b3a5daabbc3e82116eefd5d4ac0be`, Vercel READY `dpl_CsiDvCYFpQxTghUJ5rAUUSih6UrF`, canonical https://salesos-up-next7.vercel.app/. Work is isolated on `feat/hmrc-first-qualification` in `/workspace/salesos-hmrc-first` following the user's request to start with HMRC import/export data and use it as qualification.

Goods discovery now starts with four distinct recorded machinery/electrical traders (chapters 84/85), then verifies a unique Companies House name/postcode match and the existing equipment SIC/age/filing checks. Current source-linked matched trade qualifies company research fit for manual ownership checking without Brave. Missing/ambiguous results remain unknown/research; no FX volumes/currencies, interest, Gold, readiness or pipeline progress are inferred. Recruitment and existing independent web evidence remain compatible. Paid goods enrichment is server-gated on recent HMRC proof. Separate source cursors, duplicate/hold skips, explicit clearance, source-refresh guards and archive preservation remain. See [scope, safeguards and tests](HMRC_FIRST.md).

Run install/build/all available suites and full isolated fictional browser checks plus final-head CI before the standing-authorised automatic release. Take a fresh private recoverable backup and verify exact source/deployment SHA/READY/alias and SELECT-only record/history/settings preservation. No production data edit, migration, new paid provider/key or Focus redesign. Preserve all existing promises and older worktrees/PR #12. Track the release PR for exact results; live protected sign-in remains a separate manual check.

---

# Current update — 25 November 2026: £3m–£30m target and free company context

Released base is PR #26 at `17a5140317b2028aa353ed6d3130b80944ae53fd`, Vercel READY `dpl_EPqc9199PGVzEUfNSVibqv2vuACy`, canonical https://salesos-up-next7.vercel.app/. The user chose £3m–£30m annual turnover initially, with later adjustment, after discussing HMRC/GLEIF first and news later. Work is isolated on `feat/free-company-context` in `/workspace/salesos-company-context`.

Lead Research has an adjustable target, optional sourced annual GBP entity/group figures, zero-Brave discovery, and explicit cached free trade/ownership checks. Fresh server-side registry facts plus account-scoped saved context protect identity, duplicate/ownership holds and paid spending. Missing/group/stale turnover remains unknown and eligible; automatic accounts revenue extraction is not implemented. HMRC requires name plus postcode and samples recent goods-trade entries; GLEIF requires company number/authority plus legal name and reports available accounting parents without inferring treasury control. Context never upgrades FX confidence/readiness or generates outreach. New transfers retain research archive links; existing prospects are untouched. See [behaviour, limits and tests](FREE_COMPANY_CONTEXT.md).

Run install/build/all suites and the complete isolated fictional browser suite plus final-head CI before the standing-authorised automatic release. Fresh private backup, exact source/deployment SHA/READY/alias and SELECT-only record/history/settings preservation remain mandatory. No migration or new paid service/key/infrastructure. Preserve earlier worktrees and PR #12. Track this release's PR for exact results; live protected production sign-in stays a manual check.

---

# Current update — 25 November 2026: screen before spending Brave credits

Based on released main `a5da859` (PR #25), `feat/pre-search-screening` adds shared, conservative pre-search fit gates to new discovery and saved-company web research. Official profiles must be active private limited companies at least two years old, with completed non-dormant accounts, acceptable legal/filing checks and targeted temporary staffing/HR or equipment wholesale SICs. Generic placement-only, holding/head-office, young and unknown records are held with reasons. Existing research and CRM decisions are retained; older registry checks can be refreshed without Brave. See [rules, verification and limits](PRE_SEARCH_SCREENING.md).

The server refreshes authoritative profile facts and reads the caller's own RLS-protected saved workspace before spending. Existing prospects/held duplicates/opt-outs and previously tracked discoveries are skipped; saved research requires a persisted unchecked/unresearched selection. Four companies/eight request attempts per action remain the maximum. No scheduler, daily/monthly quota ledger, new paid service, migration, outreach, activation or production record edit. Concurrent identical research from two sessions is still a quota risk; this is not a transactional credit reservation system.

Run install/build/all unit/API suites and the complete isolated fictional browser suite plus final-head CI before the standing-authorised automatic release. Take a fresh private recoverable backup, verify exact production deployment SHA/READY/alias, and SELECT-only record/settings preservation. Live signed-in acceptance remains the user's separate check; do not spend real Brave credits for automated tests. Track the release PR for exact results.

---

# Current update — 25 November 2026: Focus performance

PR #24 is released at `7f4c6ddf4cd7bfcbc228de70ae3b8ab3a69bd332`, Vercel READY `dpl_GyfttgkSKxkGRm1rUo56ZaCJ7awa`, canonical https://salesos-up-next7.vercel.app/. Manual Cold Call Mode and passive minute tracking are preserved.

The user reports slow task navigation/call logging. `fix/focus-performance`, based on that main in `/workspace/salesos-performance`, removes repeated daily-minute calculations inside queue counting, reuses London timezone formatters, and memoizes unchanged Focus statistics (including the twice-rendered industry supply). A synthetic 442-company/600-call diagnostic reduced queue counting from ~5.85 seconds to ~5 milliseconds. No production records were used or changed; no business rules, data formats, APIs, settings or screen design change. See [measurement, regression coverage and limits](FOCUS_PERFORMANCE.md).

Run build, all available unit/API/performance suites and the complete fictional browser suite, including large-workspace interaction checks and final-head CI. Existing state changes/time ticks must refresh derived values; do not add a stale state-identity cache to legacy mutable functions. Standing automatic release is authorised after fresh private backup, exact tested-tree deployment/alias and SELECT-only workspace preservation checks. Preserve PR #12 and other branches/worktrees. No migration or production record edit is required.

---

# Current update — 25 November 2026: restore manual Cold Call Mode

The user prefers the original on/off Cold Call Mode over the “100-minute focus” badge. `fix/restore-cold-call-toggle` is based on current main `aea1d3a` (PRs #19–#23 Lead Factory/research are preserved). The toolbar always shows Cold call mode again. An explicit toggle atomically saves `coldCallMode` and disables the older `kpiFirstMode` queue gate, so OFF makes the full eligible queue available immediately and ON stays calls-only even after 100 minutes. Due promises/meetings, industry/queue filters and all contact/ownership checks retain their existing priority. Unchanged legacy settings remain compatible until the user chooses a mode; no automatic workspace migration occurs on load.

Minute totals, the 100-minute progress bar and call-log import remain available in collapsed Session details in either mode; the top timed badge is removed. Mode changes never create outreach, reset progress, activate reserve leads or change other settings. No schema, pipeline/readiness, follow-up or Lead Factory changes. Validate the legacy zero-minute workspace, OFF/ON/reload/target-completion cases in all three engines, protected commitments and preservation of minute history; all available unit/API/browser suites and final-head CI are required before the standing-authorised automatic release. Take a fresh recoverable private backup and verify deployment/alias and SELECT-only record preservation. No migration or production record edit is required.

---

# Current update — 23 November 2026: clearer alternative-number calls

PR #17 is merged at `bb853d96329701e18f985092fdf0e9c911a6544c`, deployed READY as `dpl_DoDQmsXKBQRVpXz37c9aSCVicUCq` on https://salesos-up-next7.vercel.app/. Build, all fourteen unit suites and the complete isolated browser suite passed; exact results are in PR #17. The latest pre-release backup was revision 188; post-release revision 191 retained every prior record, unchanged settings and automatic replenishment OFF. Those older backups must never replace newer user work.

The user asked for a useful improvement while travelling home. `fix/call-task-clarity`, based on this main, addresses the misleading “alternative verified contact number” task. Active number-repair calls now explain the recorded bad-number history when available, identify the selected contact/number type, explicitly state when the route is unverified, and give a concrete contact-confirmation objective and normal next-action guidance. Legacy stored task titles/history remain intact; new repair tasks use “Try alternative contact number”. Protected commitments and unrelated tasks retain their existing objectives. Shared phone-method lookup keeps explanation and clipboard tied to the same route; no ranking, scheduling, readiness, stages, reserve settings or cloud contracts change.

Validation includes pure-context and stale/foreign-route guards plus fictional browser execution in both legacy and Intelligence modes, preserved stored history, neutral copying and the actual No Answer retry. Standing automatic release is authorised after final build/unit/browser/CI checks, fresh private backup, exact deployment/alias verification and SELECT-only production-data preservation checks. No migration or production record edit is required. Preserve independent PR #12 and all older worktrees.

---

# Current update — 23 November 2026: compact daily calling screen

Work is on `fix/compact-focus-screen`, based on released main `18feca4` (PR #16). It incorporates the previously unreleased pinned-phone fix and preserves PRs #14–#16, including the single **100 KPI minutes** unlock target, call-history reconciliation and reserve safeguards. The older `fix/pinned-phone-copy` branch is superseded by this combined release. Keep separate PR #12's company-briefing work independent.

Focus now shows compact queue/navigation controls followed immediately by the prospect's company summary and call objective. Full KPI tiles, paste-call-log launch, recent tasks, industry reserve link and mode explanations remain in a collapsed **Session details & tools** disclosure; Power Hour is below the task card. Phone number, Copy number and all six existing outcomes stay in the same pinned bar, using the selected task's actual contact method. No changes to sales rules, data/schema, cloud contracts, stages/readiness, KPI calculations, scoring, commitments or reserve settings. See [layout and regression coverage](FOCUS_CALL_CONTROLS.md).

Run build, all fourteen unit suites and the complete fictional-only isolated browser suite before the standing-authorised automatic release. CI must pass on the final source head. Feature-branch deployments are disabled. Fresh recoverable production backup: `/workspace/work/private-compact-focus-release-2026-11-23/SalesOS_before_compact_focus.json`, revision 180, SHA-256 `7047f19613b080d55e4c2d3011723c42dcdb4c923dd4e69c3d9f2173b185bae8` (442 companies, 508 contacts, 293 tasks, 888 activities). Never restore it over later user work. Verify deployment SHA/READY/alias and read-only data preservation; signed-in work-browser acceptance remains the user's separate check. Track the combined PR for exact CI and release results.

---

# Current update — 23 November 2026: copy and log from the same pinned bar

PR #13's call outcome bar is deployed on main `bde567c4a8674bf89a1950ec7fe3662d52616298`. The user reported that copying the number still required scrolling. The follow-up `fix/pinned-phone-copy` in `/workspace/salesos-phone-copy` moves the active call's number and single Copy number button into that persistent bar, keeping current contact/company identity and all six outcomes together. Historical/non-call copying retains its existing inline placement. Existing task/contact/method binding and clipboard action are reused; copying never logs outreach.

Automatic release remains authorised in AGENTS.md. The regression checks that copying and logging are simultaneously visible/hit-testable without scrolling on desktop/mobile/landscape, correct clipboard values after task changes and explicit alternative-number selection, no duplicate active Copy button, and no sales-data mutation from copying. All other existing unit/build/browser checks remain required. No database migration or data write is needed. See [call controls](FOCUS_CALL_CONTROLS.md); keep the separate company-briefing PR #12 untouched. Track this follow-up PR for release details.

---

# Current update — 23 November 2026: call outcomes without scrolling

Production main is `558fe970840d2514cec333df20e43b30ec10172c` (PRs #10/#11 merged and deployed). The user's standing automatic-release instruction in AGENTS.md remains active. The current fix is `fix/focus-call-controls` in `/workspace/salesos-call-controls`, based on this main. A separate expandable company briefing PR #12 was already open; preserve its independent work and do not replace main from its older base.

The user reported needing to scroll to log calls. Active call/callback outcomes now stay in a fixed bar above the stats strip, with current contact/company identity, the existing one-click/dialog handlers and responsive wrapped labels. Historical review/empty states show no call bar. Dynamic bottom spacing keeps page content reachable and notifications/dialogs clear; instant outcomes ignore a second mouse double-click against the next task. No data/schema, scoring, scheduling, readiness, stage, reserve or XP changes. See [behaviour and fictional browser validation](FOCUS_CALL_CONTROLS.md).

The change is authorised for automatic release after build/unit/browser checks. Feature-branch deployment is disabled; obtain a fresh private workspace backup before the main release, preserve all production records and stop/report a failed release step. Earlier draft-only notes below are historical. Track this fix's PR for final commit, checks and deployment details.

---

# Release update — 23 November 2026: standing automatic releases

The user now authorises routine tested SalesOS releases automatically, with no further merge/deploy confirmation. This supersedes the older draft-only approval notes below; the production-data protection constraints remain. See AGENTS.md for the exact standing instruction.

PR #10 is merged at `595a6a985b12bffb6c8f7715ff8834263e907885` and deployed READY as `dpl_JAG16kngxcXX5xQR9aWnPnfbXnSG` (`salesos-7s1l7pnow-up-next7.vercel.app`), assigned to the existing production aliases. No database migration is required. The canonical application is https://salesos-up-next7.vercel.app/ and remains Vercel-authentication protected.

PR #11 has been retargeted to main and incorporates the released dependency. Re-run its final-head checks before the authorised automatic release. Its application/test source was verified at `7feb4b3`; subsequent changes in this release step record authorisation/status only. Track [PR #11](https://github.com/brandon12001/salesos/pull/11) for its final merge SHA, deployment ID and verification receipt. Do not rerelease from the old industry worktree.

A fresh direct app-restorable JSON backup of the user's current workspace, revision 122, was saved privately before release at `/workspace/work/private-release-2026-11-23/SalesOS_before_PR10_PR11.json`, SHA-256 `66e90950598a30845b57f6797998842981b390b0aa1dce23e6887395b5f94d97`. It includes 442 companies, 508 contacts, 195 tasks, 784 activities and all 437 call-preparation records. Production verification is read-only; do not restore this or an older backup over later user work. Hosted signed-in/physical-device acceptance remains the user's manual check; isolated Auth/Postgres browser checks do not establish live account sign-in.

---

# Current update — 23 November 2026: commercial work queues (first increment)

The user approved the recommended first implementation of the Opportunity Intelligence idea: four Focus work queues using existing evidence and human-approved research. Work is on `feature/opportunity-queues` in `/workspace/salesos-opportunity-queues`, **stacked on draft PR #10**, head `3fd3fae71b333cf3c8b120de75adafec0f861f0d`. Production main remains `e19f5b2`; neither branch has merge/deploy approval. Release #10 first, then retarget this PR and recheck before release. Preserve the separately backed-up older industry attempt in `/workspace/salesos`.

Implemented: Opportunities > Qualified > explicitly approved Gold > Standard, one-click filters/counts, global due-commitment priority, shared Industry/Cold Call/Power Hour filtering, conservative existing-evidence derivation and reasoned manual review/corrections. Original research, readiness, lifecycle, pipeline, contacts, tasks and sales history are preserved. The audit also closed missing ownership-clearance checks in legacy Focus and at outcome submission. Optional compatible metadata only; no migration, production data changes, paid research API, enrichment or new infrastructure. All feature-branch deployments are disabled.

See [work-queue rules, evidence requirements, verification and deferred scope](OPPORTUNITY_QUEUES.md). The 437-company cleaned-workbook intake below is already saved; do not rerun it or replace the workspace with a CSV. Production rollout and hosted work-browser acceptance remain separately approved work.

---

# Current update — 23 November 2026: cleaned call preparation

Actual released main is `e19f5b273a7ae444461edb4b98e40ad8a948b3f0`: PR #8 Industry Focus and PR #9 Business Clarity were merged and deployed after PRs #6/#7. Current production deployment is `dpl_CMfnRGH41PuvLM9rokAb37K2be83`, canonical https://salesos-up-next7.vercel.app/. Earlier review/draft statements below are historical. There were no open PRs when this work started.

New work is `feature/call-ready-preparation`, based on that current main in `/workspace/salesos-current-review`. The older uncommitted industry attempt in `/workspace/salesos` is preserved separately and must not overwrite the shipped recovery branch.

The user authorised uploading the cleaned workbook **with the recommendation to preserve original scoring evidence and keep call preparation separate**. The 23 Nov data intake is completed: 437 matched company call-preparation records, including the previously skipped missing-domain group, with 102 specific clues / 335 intentional blanks. Original scoring research and all contacts/tasks/history/settings/CRM fields remain intact; the missing company description was also populated through existing guarded enrichment. Fresh backup and exact readback receipt are in private `/workspace/work/private-call-ready-import-2026-11-23`. Do not restore the older ten-prospect fixture or replace the current workspace from an old source CSV.

The corresponding UI/importer changes are **draft review only; no merge/deploy approval**. Upload permission is not code-release permission. Metadata storage is compatible with old v3 clients; the new Focus display requires the approved client release. See [design, import mapping, evidence preservation and validation](CALL_READY_PREPARATION.md). Feature-branch Vercel deployments are disabled. No migration or new dependency/API is required.

---

# Current update — 18 November 2026: company research and execution feedback

The user requested one-click Companies House / website research and professional Focus completion feedback, with draft PR only. Work is on `feature/company-research-feedback`, **stacked on PR #6** at `1b9cbd2`. PR #6 is still draft/unmerged; production main remains PR #5's `e9705a7`. Merge the dependency first and retarget this branch to main after explicit approval; do not duplicate/revert its Salesforce Lead work. New feature-branch Vercel deployments are disabled.

Implemented: reusable always-visible research links in active/review Focus, Save & Stay, prospect details and Salesforce queue/preview; safe HTTP(S) URL validation; explicit verified website edit with stale-write guard and no replenishment; CSV destination/path preservation. Accepted actions get immediate local/queued feedback, cloud-confirmed green completion feedback, neutral task navigation and first-time evidenced commercial/call milestones. CSS-only effects respect reduced motion; celebrations and call milestones are configurable. No sales rules, XP, schema, APIs, infrastructure or production data are changed.

See [behaviour, dependency, validation and limitations](COMPANY_RESEARCH_FEEDBACK.md). Validation uses fictional-only localhost Auth/Postgres/REST/mail and intercepted external destinations. Real website/legal-entity identity and subjective work-browser acceptance remain manual; no production workspace or real company was used as a test fixture. Earlier PR #6 Salesforce field/record-type/SSO limitations remain unchanged. No merge/deployment is authorised by this request.

---

# Priority update — 18 November 2026: prefilled Salesforce Leads (draft PR #6)

The user corrected the record type: **Salesforce Leads, not Contacts**, and approved URL-based New Lead navigation with prefilled values. The same branch/draft [PR #6](https://github.com/brandon12001/salesos/pull/6) now adds the fixed approved organisation/path, separate recordTypeId, seven-field preview and launch, exact Industry choices supplied by the user, popup/copy fallbacks, manual saved confirmation, and Create Lead actions in Focus, historical review, the Lead Queue and Prospects contact cards. Existing per-contact status metadata is retained for compatibility. PR #5 is merged/deployed; this branch already contains it.

The user also supplied form labels for Company Registration Number, Lusha Job Title and Position. Their API names are unconfirmed. Extra copy-only helpers are provided, with no guessed custom URL mappings; standard Title remains the explicitly requested job-title mapping. Existing Lusha/United Kingdom form defaults are untouched. Actual record-type/layout/custom fields/SSO behaviour remain manual checks: the anonymous live probe failed to connect, and automated browser redirects are intercepted fixtures, not live Salesforce verification. No Salesforce Lead was submitted. See [workflow, sources and cancel-only manual test](SALESFORCE_CONTACTS.md).

Do not merge/deploy or alter real prospects, and do not submit fictional Leads into production Salesforce, without explicit approval. The old no-integration restriction still excludes APIs and automatic submission; the new explicit exception permits only the approved URL navigation. No database migration is needed.

---

# Current update — 18 November 2026: manual Salesforce contact administration

This section supersedes older release statements below. The user approved PR #5 with “Deploy it”. It was merged as `e9705a7ba1e5de2791e999e4447636aaafbeb2d1` and released READY in Vercel deployment `dpl_EybRtFNkDJXFi9RDBxacNdXj8MZs`, https://salesos-n3t0l19rc-up-next7.vercel.app, canonical https://salesos-up-next7.vercel.app/. The production tree exactly matched tested PR head `d015676`. No database migration or workspace write was performed. Live authenticated acceptance remains a manual user check; deployment assets returned HTTP 200.

The next user request is **Salesforce Contact Queue & Focus Mode Quick Add**, implemented on `feature/salesforce-contact-queue` from released main. This means manual copy/confirmation only, never a Salesforce integration. Contact creation status is independent of company ownership. See [workflow and limits](SALESFORCE_CONTACTS.md) and [validation](SALESFORCE_CONTACTS_VALIDATION.md). All seven unit/regression suites, strict production build and the full isolated production-bundle browser suite pass locally, including 350-contact queue, clipboard fallback and status sign-out/sign-in.

This phase is **draft PR only**: do not merge, deploy, run production migrations or alter real prospects without new approval. The earlier PR #5 deployment approval does not cover this work. Feature-branch deployment is disabled in `vercel.json`. There are no open competing PRs at branch creation; old manual-email/Lusha branches were inspected, and their changes already exist in main. Preserve Focus Mode 2.0 and its independent seven stages/eight readiness levels. Use synthetic accounts only; never reset production to the original ten-record fixture.

---

# Current update — 18 November 2026: Focus Mode 2.0 review candidate

This section supersedes older release states below. PR #4 (Intelligence v1 / Cold call mode) was approved, merged and deployed. Current production main is `b2c388c0fda805cb614c9aaebc5a5f0c4fe23cea`; immutable deployment https://salesos-i13a9nlsl-up-next7.vercel.app and canonical https://salesos-up-next7.vercel.app. Earlier draft/unmerged statements below are historical.

New work is on `feature/focus-workflow-v2`, based on that main, in **[draft PR #5](https://github.com/brandon12001/salesos/pull/5)**. Initial workflow implementation commit: `057dfb641daed5d4f1e547935bd553ac09866972`. The user requested **draft PR only; no merge, deployment, production migration or real workspace changes**. Vercel deployment is disabled for the feature branch. Implementation and synthetic tests are described in [Focus workflow v2](FOCUS_WORKFLOW_V2.md).

Implemented: Save & Stay/Next, session task navigation/review, same-contact channels, accepted/deduplicated manual follow-up email, searchable persisted history and audited simple edits, Answered — No Conversation. **Outcome-changing correction/reconciliation is deferred to a separate PR**, as explicitly permitted by the request; this release keeps outcomes read-only.

Production data has progressed beyond the initial ten prospects. Never restore an old ten-record snapshot or use production records as test fixtures. This phase uses disposable local Auth/Postgres and fictional browser accounts only. No new migration or infrastructure is introduced. `npm test`, `npm run build` and the full production-bundle `npm run test:browser` all pass locally. See [validation and limits](FOCUS_WORKFLOW_V2_VALIDATION.md). Await explicit approval after review before publishing to production.

---

# SalesOS — current Codex handoff (17 November 2026)

## Intelligence development — current branch, 18 November 2026

The user supplied the “Build SalesOS Intelligence v1” request and authorised a feature branch plus tested draft PR only. Draft [PR #4](https://github.com/brandon12001/salesos/pull/4) is open for review. Work is on `feature/intelligence-v1`, based on PR #3's merge `2ff33ace`. See [Intelligence v1 configuration, behaviour and limits](INTELLIGENCE_V1.md). Do not merge, deploy, alter the live workspace, apply production migrations or enable production replenishment without new explicit approval. Fictional-only isolated tests are required; do not export/manipulate the ten real prospects for testing.

The user subsequently requested an on/off Cold Call Mode. The draft adds a persisted Focus filter across legacy/shadow/enabled modes, leaving routine non-call work queued and protecting due promises. Preference-only saves do not run replenishment. This remains review-only and does not authorise deployment.

PR #3 **was** approved, merged and deployed on 17 November 2026. Production client deployment `dpl_8SYBAzmf5xX69ZeWYEAJojaWdcp2` reached READY before reviewed migration `20261117163144_immediate_workspace_conflicts` was applied successfully. Recoverable backups were created before that rollout. Post-rollout comparison confirmed the unchanged revision-3 workspace: ten prospects, five active/five reserve, 17 activities and automatic replenishment OFF. The rollout record in [PR #3](https://github.com/brandon12001/salesos/pull/3) supersedes the pending/approval statements in the historical reliability sections below. Hosted authenticated UI/physical-device acceptance remains distinct from isolated browser CI.

## Reliability phase — historical pre-rollout instructions

The user has frozen their ten real prospects for testing and prohibited new production merges/deployments without approval. Reliability work is isolated on `reliability/daily-execution`, using fictional records, localhost Auth/Postgres/REST/mail containers and separate browser contexts. Production received only read-only metadata/advisor checks; revision 3 and its document fingerprint matched before and after the audit. Do not reuse the earlier production-intake authorisation for testing or deployment.

See [the reliability audit](PRODUCTION_RELIABILITY_2026-11-17.md) for fixes, test evidence, approval-dependent client/SQL rollout and manual acceptance. The user chose to verify hosted sign-in separately. A local full-stack pass is not proof of physical-device or hosted Auth configuration. The pending SQL conflict migration has NOT been applied to production.


## Current release and first batch — supersedes all status below

- PR #2 was authorised for release in the user conversation and merged as `73923dc8e307f9863103a0226c347b750d9088d9`. Vercel production deployment `dpl_8YijqDP1bgdRM1qCMzHV5GFEwXGR` reached READY. Canonical app: https://salesos-up-next7.vercel.app/ . Deployment protection remains enabled. Do not treat this PR as draft or unmerged.
- Merge CI passed: https://github.com/brandon12001/salesos/actions/runs/44114897910 . All four test suites and TypeScript/Vite build also passed in the cloud before release. Later documentation commits may advance main; inspect its current tip.
- The user created a fictional prospect in the signed-in production app. A targeted database read confirmed that exact company, Prospecting stage, readiness 1 and one pending task at 15:25:47 UTC (revision 2). The cloud write is verified.
- The user supplied the enriched ten-contact CSV and explicitly confirmed checking all ten companies manually. Treat dated CRM Clearance/Note fields as their attestation; do not ask them to reconfirm these same ten. The original source status wording predates that confirmation. Existing holds, opt-outs and newer evidence must still be preserved.
- The actual importer/engine prepared the batch against a backed-up workspace copy: ten new companies first entered reserve, then the top five eligible scores were explicitly activated. Five remain in reserve; automatic replenishment is OFF. The known fictional test remains stored as Disqualified with a test-only reason; its sequence task was cancelled, not deleted.
- A connected database operation scoped to that account and expected revision 2 committed at 15:32:40 UTC (revision 3). Readback confirmed ten scored prospects, five active, five reserve, five pending tasks and one excluded fictional test. The revision condition protected concurrent edits. No schema, permissions or authentication settings changed. This was controlled server-side intake using the shipped importer, not an authenticated browser upload test.
- Private backup/preparation files are under `/workspace/work/private-intake`; user CSVs are in private attachments, outside the repository. Do not commit contact details or these private files to this public repository. Synthetic fixtures remain the test data.
- **Still to verify:** user-browser reload of the imported batch, a second authenticated browser/device, and authenticated offline/conflict/lock recovery through UI. Do not claim these passed based on controller tests or database reads. The agent's cloud browser was signed out; no authentication tokens were copied or fabricated.
- **Next action:** have the user refresh production and confirm five active tasks/prospects and five reserve companies, with the fictional test excluded. Do not reset or reimport because the agent's browser is signed out. Keep Focus Mode minimal and preserve all existing buyer/task/opt-out rules.

## Historical pre-release handoff

The sections below retain the earlier review history. Their draft/unmerged, empty-database, unavailable-CSV and unconfirmed-clearance statements are superseded by the current release update above. PR #2 includes PR #1's identity fix; do not merge PR #1 separately without reconciling overlaps.

> **Current status supersedes the historical first-build instructions** in `docs/ENGINEERING_HANDOFF.md`, the original status sections of `AGENTS.md`, and the initial rollout description in `docs/CLOUD_AUTOSAVE.md`. Read those files for architecture and safeguards, but do **not** treat the original TypeScript build failure or the original lack of Supabase configuration as the current situation.

## Follow-up PR #2 validation

Validation resumed from `2fb36c9c7987fc9189a362a47c3e5a3918b227e6`. Clean install, all four automated suites and TypeScript/Vite production build passed. Isolated headless Chromium checks passed against the built app for synthetic full-header CSV preview/import, activation and CRM/reclaim gates, repeated-import preservation, callback priority, reload and fresh-browser-context JSON restoration. A reproduced bug where an explicitly cleared CRM activity date reused the historical date was fixed with regressions. See [PR #2 validation evidence and limits](PR2_VALIDATION_2026-11-17.md).

PR #2 remains a draft; production has not been changed. The successful real Supabase sign-in/empty-workspace verification below remains valid; authenticated prospect saving and cross-device/offline/conflict UI acceptance remain incomplete. Use the current branch tip and its latest CI run for subsequent work, rather than treating the earlier feature head below as current.

## Repository, branches and deployment

- Repo: `brandon12001/salesos`. The `main` production head last verified at `83e3d0b5c878da71f5263ece1134db5966b080f1`.
- Work in `feature/scored-lead-reserve`, head `078b4a3a8a9cabaa96e80b6f75119fa686153bcd` at last verification.
- Draft PR **#2**: https://github.com/brandon12001/salesos/pull/2 ; currently open and mergeable. It includes the LinkedIn contact identity/dedupe work from draft PR #1, so avoid merging #1 separately without reconciling overlaps.
- GitHub Actions `Validate SalesOS` passed on this branch head: `npm ci`, `npm test` (core, scored importer, reserve/reclaim, autosave), `npm run build`. Prior failures in intermediate commits were corrected; inspect the latest run rather than older failures: https://github.com/brandon12001/salesos/actions/runs/44080460427.
- Vercel preview for this branch head built READY: https://salesos-45tdffsf4-up-next7.vercel.app . Preview may have deployment protection. This is **not** the live production release.
- Production `https://salesos-up-next7.vercel.app` remains on `main`. No scored-reserve/Duplicate-Queue deployment to production or merge has been authorised.

## Supabase — corrected status

- Supabase project `yzluyxqbohzkmctgvtwf`, account-scoped `salesos_workspaces` and `salesos_snapshots` with RLS, automatic cloud autosave code and revision-conflict protection are set up. Public Supabase Vite configuration is present on Vercel.
- User confirmed configuring Supabase Authentication Site/Redirect URLs. **Real sign-in succeeded** on 17 November 2026 at approximately **11:33 UTC**, and Supabase confirmed **one authenticated user and one saved cloud workspace (revision 1)** at 11:33:39 UTC. At that verification, the workspace had **0 leads and 0 tasks**; manual snapshots table had 0 rows.
- Therefore, do **not** say authentication is entirely untested or the database is empty. Also do **not** claim end-to-end cloud persistence is fully verified: **saving and reloading an actual fictional prospect, separate-browser/device sign-in, conflict recovery and offline recovery remain to be tested via UI**.
- The introductory `docs/CLOUD_AUTOSAVE.md` deployment status predates the user's successful setup; its design/security testing remains relevant. Keep production data safe, avoid accidental resets or preview-to-production writes, and never expose secret/service-role credentials.

## Current product scope in PR #2 (already implemented)

1. **Research outside SalesOS:** ChatGPT researches and ranks candidates before upload; SalesOS makes no paid AI calls.
2. **Evidence-backed CSV import:** Opportunity Score 0–100 + Research Date/Rationale/Sources/Confidence; company registration number when known; contact columns and original call objective/research hypothesis. New companies default to **reserve**, pipeline **Prospecting**, readiness **Level 1 Unaware**, with **no outbound tasks**. Existing prospect statuses, history, opt-outs and readiness are protected; LinkedIn canonical contact dedupe and legal-entity safeguards added.
3. **Ranked Lead Reserve:** Manual activation of top eligible leads in batches; auto-replenishment **off by default**, with score, supply, batch and active-prospect caps. Buyer Readiness and 7 acquisition stages remain **independent** of research score; existing engaged opportunities and promises outrank new cold leads.
4. **Manual Salesforce ownership checks:** No Salesforce integration. `Unknown` and `Hold` cannot activate. A normal available prospect needs explicit recent clearance (max 30 days) and a contactable, unsuppressed method. Scores never imply FX volume or ownership.
5. **Duplicate Queue:** Salesforce-owned/unavailable companies are **banked**, not thrown away. User records *last qualifying Salesforce activity*; review date is **three calendar months after that date** (proper month-end/leap-year handling). Unknown date stays unknown. Recheck CRM at review; newer qualifying activity resets clock. User manually submits the internal request, then logs it; `requested` is not an approval. Only an **explicit approved reassignment** changes a held company to `Cleared`; `declined` remains held. Importing a newer `Cleared` CSV cell may **not** silently remove an existing hold. No automatic calling or ownership claims.
6. **Navigation and UI:** Distinct `Lead Reserve` and `Dupe Queue`, due-review badge, reserve/CRM status controls and guarded request/decision recording. Research rationale and initial call objective surfaced in Focus Mode for newly activated sequences.
7. **Documents/tests:** `docs/SCORED_RESERVE.md`, `tests/test_importer.cjs`, `tests/test_reserve.cjs` and standard engine/autosave tests cover the above at code level.

## Latest intake files — user conversation, NOT in GitHub

- The user supplied a 10-row replacement CSV, and a scored 10-row enriched CSV was created **in the conversation**. **Neither is automatically part of this repository. Do not pretend the files are available in the Codex workspace.** Ask for the user's approved/redacted file or construct a **synthetic fixture with identical headers** to test importer compatibility.
- Source-style headers include `company_name`, `contact_name`, `mobile_e164`, `mobile_display`, `email`, `sector`, `call_objective`, `research_hypothesis`, `salesforce_status`, `last_meaningful_activity`, `owner_managed_verified`. Scored output also includes a **`Mobile Phone`** column to ensure the current importer reads telephone numbers, plus `Opportunity Score`, `Research Date`, `Research Rationale`, `Research Sources`, `Research Confidence`, `CRM Clearance`, `CRM Checked Date`, `CRM Note`, `CRM Last Activity Date`.
- All ten imported-candidate CRM clearances were set to **`Unknown`**. The filename's words `unowned_unverified` **are not evidence of Salesforce availability**. Four candidates overlapped an earlier researched batch; overlap across CSV files is **not** proof of Salesforce duplicate ownership. The importer should not reset status, readiness, activity history or CRM holds on repeated uploads.
- Do **not** commit, print in public GitHub comments, or seed personal/employer-owned lead contact details in this public repo; follow user/employer licensing, permission and privacy requirements. Neither FX volumes nor financial value were established by research.

## Next engineering actions — priorities

1. **Review PR #2; do not rewrite what already passes.** Run `npm ci && npm test && npm run build` against latest head before reporting.
2. **Browser acceptance test** with synthetic company/contact records: scored importer preview/commit, unknown clearance, CRM holds entering Duplicate Queue, missing activity date, exact three-month deadline, recheck/new activity resetting clock, request pending, approved/declined decisions, and protected opt-outs. Confirm no held/unknown lead creates an actionable outbound task.
3. Verify legacy user data still normalises and all eight Buyer Readiness levels/seven pipeline stages survive; verify promised callbacks still outrank fresh cold outreach in Focus Mode. Confirm repeated CSV imports don't multiply companies/contacts/tasks or override existing sales work.
4. **Complete cloud E2E:** sign in to production with a fictional contact, save, reload and verify persisted row, then test on a second browser/session and negative/conflict/offline cases. Avoid real employer-owned data until approved. Preview authentication might have separate redirect allow-list issues; do not equate preview status READY with logged-in UI acceptance.
5. Consider **synthetic full-header CSV test fixture** mirroring the user's latest export. Preserve unverified status; distinguish provider names/company aliases from legal-entity identifiers. Source `mobile_e164` isn't automatically mapped by the importer, but the enriched file contains `Mobile Phone` for compatibility; confirm live preview behavior.
6. After review, report exact verified/unverified results, propose corrections only where needed, and request explicit approval before merging PR #2 or changing production. Do not add AI research, Salesforce/Teams/Outlook integrations or a new pipeline stage.

See `docs/SCORED_RESERVE.md`, `docs/CLOUD_AUTOSAVE.md`, `docs/ENGINE_RULES.md` and `docs/ACCEPTANCE_TESTS.md` for detailed requirements.
