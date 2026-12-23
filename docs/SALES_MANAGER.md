# Sales Manager

Open **Opportunities → Sales Manager**. Focus and Friday Mode also show a small review button while there are checks. If the current company has a check, that button brings it to the top. Otherwise the strip summarises the outstanding work across the book.

## How to read a review

- **Check first** covers possible restrictions, rejections, failed delivery, a buyer's timing request and unavailable contacts. Verify the note and use the existing controls to record any restriction. A text match alone never changes contact permissions.
- **Commitments** covers timing conflicts, upcoming or overdue promises, meeting outcomes, dates that need checking and ownership clearance that could expire before the slot.
- **Revenue** covers pricing, applications and payment or activation questions. Verify the status with the owner.
- **Next steps** covers referrals and recorded opportunities with missing, overdue or generic follow-up.

The list shows one primary check per company. Expand the evidence and check the original conversation. A missed dial cannot erase an earlier buyer instruction. A later signal from someone else cannot clear a contact restriction. Reserve and blocked work can surface for internal review. Closed, company-suppressed and completed acquisitions stay outside this list.

This is an advisory view of the loaded SalesOS workspace. It does not read external inboxes or CRMs, identify companies absent from the workspace, change the order of calls, promote leads, or create tasks. Changes made separately through the existing prospect and opportunity editors still require the usual save and checks. No background service runs when the app is closed.

## Note checks

English phrase checks run locally. They can miss wording or flag an old, quoted or ambiguous statement. The list is a prompt to inspect the evidence, never a determination of intent, meeting attendance, payment or contact permission.

**Check a note** is a temporary scratchpad. Existing call, meeting and deal forms still save notes as usual on explicit submission. On browsers with a ready local language model, **Review note with on-device AI** requests a second reading only when clicked. Each request uses a fresh session for one note of up to 4,000 characters. The result must quote the note and can include verbatim timing or amounts. A conflicting AI result preserves the rule-based caution. No paid model, remote AI endpoint, installation, download or API key is required. Missing support and invalid results leave the local checks available.

## Verification

Run `npm run test:manager`, `node tests/browser/sales_manager.cjs`, `npm test` and `npm run build`. The isolated browser suite includes the review journey, narrow screens, current-company priority, state and network assertions, and a simulated language model. Simulated responses check the interface and validation. They do not establish real model quality or availability on a particular laptop.
