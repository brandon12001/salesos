# Callable cold prospect top-up

Enable **Keep up to 300 callable cold contacts active** in Lead Reserve and save. This opt-in mode replaces automatic task-floor / KPI reserve activation, not manual activation, commitments, or supplemental calls from already active accounts.

The count is working stock, not today's task count. A slot requires an active cold account, recent manual Salesforce clearance, an eligible exact title, and a usable distinct phone route. Negative Nurture, Disqualified, held or opted-out records, paused/completed/blocked cold sequences, known wrong contacts, invalid numbers, and protected follow-ups are outside this count. Short scheduling delays alone do not remove a slot.

On a saved change or an app refresh/day rollover, SalesOS fills the gap from the existing ranked reserve. The candidates must pass current score, commercial, clearance, suppression, duplicate-company and callable-route checks; the first call is pinned to the approved contact and number. If there is not enough suitable reserve, it shows the gap without adding weak prospects. It does not send anything, buy data, or activate through Salesforce. It does not retire or swap existing leads automatically.

This is a browser workflow on the normal revision-guarded workspace; it does not run with SalesOS closed. First sequence step must be a call. The current workspace is never used as a test fixture.
