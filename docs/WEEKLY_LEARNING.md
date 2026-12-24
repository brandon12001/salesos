# Weekly review

Open **Core 500 → Weekly review**. The analysis uses the visible working book, including eligible companies outside the 500. Opening reports never logs a call, changes a task or starts a trial. No new integrations, model downloads, scheduled jobs, keys or paid requests are involved.

## What to do

- **Coach** suggests a question based on missing evidence in the latest eligible conversation per active company. Start with seven London dates or look back 30 days. Open the evidence to check the notes. A missing note may reflect incomplete logging. Optional on-device AI uses the existing quote-checked reader, only on an explicit click in a supported browser with an available model. No model output is saved.
- **Call times** separates pickups from substantive outcomes on first logged routine calls in the last 90 complete London dates. The contact’s current title is a proxy for the person dialled. A gatekeeper can pick up. A sufficiently clear pattern can appear inside Focus’s explanation. The hint cannot reorder tasks.
- **Follow-ups** starts with an unanswered first logged routine call. Compare the order of up to two confirmed follow-ups during days 1–7 with results during days 8–30. Companies showing early responses or commitments are left out of this comparison. Early results are shown separately. Current title and industry views cover the full 30 days. No credit for opening a draft.
- **Companies** opens the existing conversion analysis on hedging evidence. We require a dated finding imported by the first outreach. Company, group, natural offset and explicit negative stay separate. Missing, unclear and later evidence stays unclassified. Current attributes and estimates can change and composition can explain differences. No revenue is inferred from a stage.
- **Weekly test** compares a single alternative question with the usual company-specific prompt or a previously saved question. When a repeated discovery gap has a matching test it is suggested first. Pick a question and start a seven-day trial. If it is inconclusive, extend it to collect more discussions. Stop at any time. Keeping a question and reverting it both require explicit action.

## Measurement rules

A trial runs from activation through the sixth following London date. A random trial ID and the company ID assign a stable group. No historic or Friday calls are enrolled. Routine Focus checks and the live route must pass before a question is offered. Promises, buyer-specific tasks, active opportunities, missing contacts and ambiguous companies are excluded. The original question is still available. The comparison measures prompts offered. SalesOS cannot check which wording was actually used.

Only the first logged discussion per company counts, including a rejection. Misses, brief answers, gatekeepers and wrong numbers do not count. Explicit interest or a booked meeting on that call is the outcome. A callback request alone is tracked separately. A booking can still await acceptance. There is no early decision. Each group needs at least 20 companies, with at least three positive outcomes in the leading group and non-overlapping 95% Wilson intervals. Repeated reviews, differences in company mix and small samples limit conclusions. A suggested change is optional.

Optional versioned workspace metadata holds the question choice, dates, trial ID and references to submitted discussions while a trial is open. Scoring rechecks the underlying evidence, including contact attribution and visible company identity. Finishing replaces the open trial with an aggregate history entry. There is no migration. An unrecognised test format disables the test and leaves the data intact.

## Verification

Use `npm run test:learning`, `node tests/test_revenue_intelligence.cjs` and `node tests/browser/weekly_learning.cjs` in the cloud development environment. All fixtures are fictional. The browser test blocks external requests and simulates the local model. Full validation includes the normal build, unit and isolated browser workflows.
