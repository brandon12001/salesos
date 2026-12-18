# Small Business and annual FX suitability

This is manual commercial segregation, independent of the seven acquisition stages, eight Buyer Readiness levels, lifecycle status and research score. It never deletes a prospect or changes confirmed discovery.

## Small Business

Small Business appears beside Opportunities, Qualified, Gold and Standard. Its badge counts prospects, including reserve entries, rather than claiming every record has a callable action. Normal Recommended Focus omits discretionary Small Business outreach. Selecting Small Business explicitly exposes its permitted due work; ownership, contact routes, dates and suppression still apply. Due callbacks/meetings/commitments stay first across queues. Active commercial conversations remain available regardless of volume. Genuine opportunities, confirmed FX qualification and prospects already beyond Prospecting cannot be demoted into this queue.

Use **Review queue evidence → Working category → Small Business**; placement reason is optional. Select another working category with the usual evidence/correction to move out. Queue history retains earlier decisions. A lower-scale FX assessment never automatically moves a company into Small Business. Automatic reserve replenishment and supplemental cold-call generation always exclude Small Business, even when its queue is selected. Explicit manual reserve activation remains subject to existing clearance and score checks.

## Commercial suitability

Expand **Review queue evidence → Commercial suitability**. Classifications are:

- **Confirmed £1m+ FX:** reviewed evidence of actual annual currency exchange of at least £1m GBP, with source/date/reason and an actual-FX basis.
- **Likely £1m+ FX:** reviewed cross-border invoicing, payroll, contractor payments or equivalent operating evidence and a reasoned £1m+ scale hypothesis. A supplied estimate must meet the threshold; it remains a hypothesis, never confirmed discovery.
- **Below £1m FX:** reviewed evidence of actual annual FX below £1m. Missing evidence or a small employee count cannot establish this classification.
- **Insufficient evidence:** the default, including unresearched companies. This is not Small Business or disqualification.

Record evidence, a source URL/reference, source evidence date, reason and any known financial reporting date. Leave unknown reporting dates blank. Turnover, total assets, international revenue and headcount are supporting indicators, not converted into FX volume. No financial or company-name screening rule is introduced.

The user clarified that this filter should remove obvious tiny companies rather than block all unresearched prospects. With `settings.commercialSuitabilityGate=1`, **Insufficient evidence remains eligible for discovery calls**. Normal cold-call Focus excludes explicit Small Business placements, assessed Below £1m FX prospects, research holds and manual exclusions. Confirmed/Likely evidence remains useful qualification information; it is not an entry ticket required before calling. Missing turnover, financial reporting dates, currency detail or FX volume never establish that a company is small. No automatic financial screening is added.

The existing setting and metadata formats are retained for compatibility; no workspace migration or bulk reclassification is needed. Historical backups without the setting retain their previous rules. The same exclusions apply in legacy, shadow and enabled Intelligence, session planning, manual action validation and automatic supply. Unknown FX companies can also pass the commercial check for opt-in replenishment, but every existing reserve score, ownership, channel, capacity and manual/automatic activation setting still applies. Automatic replenishment remains OFF unless explicitly enabled. Existing tasks stay pending, including supplemental calls; this filter does not cancel or rewrite them. Completed historical visits remain accessible, while a pending excluded visit cannot linger as an active Focus card.

Genuine opportunities, existing confirmed FX qualification, booked meetings, promised callbacks and active commercial conversations retain their next actions regardless of volume. Opt-outs, closed statuses, ownership holds and invalid contact routes still take precedence. The manual override controls cold prospecting only; it cannot grant ownership/contact permission or fabricate a classification. Research holds and optional qualification priority are independent fields. Prospects has Small Business, Research Hold, Priority Qualification and four assessment filters; priority qualification is ordered before normal fit sorting.

## Storage and verification

Queue assignments use the existing `meta.workQueues` version-1 records/events with the additional `small_business` category. Assessments use optional `meta.commercialSuitability={version:1,records,events}` keyed by existing lead ID. Events retain before/after decisions without creating sales activity, XP or readiness changes. Existing account autosave, cloud revision guards and standard JSON backup/restore carry both fields across devices. No database schema change, API integration, provider quota or new dependency is needed.

Production assignments must follow the user's exact existing-record matches, preserve the exception list and skip any record that has become a genuine opportunity or confirmed FX-qualified prospect. Deploy the compatible client first, obtain a current recoverable backup and make an optimistic revision/fingerprint-guarded metadata-only update. Preserve leads, contacts, research, activities, tasks, all unrelated metadata/settings and automatic replenishment preferences. Keep real company IDs/names and backups outside Git; unit and browser tests use fictional companies only.

Tests cover thresholds and misuse of financial indicators; legacy compatibility; manual Small Business movement/counts; normal versus explicitly selected Focus; warm/commitment exceptions; holds and overrides; both reserve replenishment engines; unchanged existing supplemental tasks; stale assessment guards; JSON roundtrip; independent sessions/conflict recovery; and mobile form/Focus layout.

## Friday Mode

Focus offers Friday Mode on Fridays in Europe/London. It uses the Focus card, company research, history, contact links, prepared email, pinned call controls and daily minutes. Previous, Next and Recommended task navigate the Friday list. Numbers with only recorded no-answers come first, ordered by most missed attempts on that exact number. Small businesses win ties. They include existing Small Business placements and companies with an entity-matched small-company or micro-entity filing. Undialled small businesses follow, then eligible small businesses with other dial history. Other companies need at least two recorded attempts on the same number, all unanswered. The Small businesses only checkbox narrows the list. Filing evidence does not change a stored classification or imply an FX volume.

Copy, skip and entry into the mode do not create activity. Logging an actual call uses the normal outcomes, KPI and callback flow. A due call is reused where available. A supplemental dial can accompany routine email work, and a call-ready small reserve company activates only on logging its first call. Held or suppressed contacts, commercial conversations, promised follow-ups, future calls and numbers dialled within the usual two-business-day retry spacing stay out. Due promises have a separate route back to Focus. The session ends at midnight UK time and preserves the normal queue selection.
