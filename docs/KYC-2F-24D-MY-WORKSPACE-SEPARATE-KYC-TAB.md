# KYC-2F.24D — My Workspace Separate Company KYC Tab

Status: `KYC-2F.24D PARTIAL — STRUCTURE IMPLEMENTED; AUTHENTICATED BROWSER CONFIRMATION PENDING`

## Root cause

The previous implementation placed Company KYC inside the `Workspace and Governance` submenu. It was not a sibling of Dashboard under the top-level workspace navigation.

## Navigation hierarchy

Before:

`Workspace and Governance → Company KYC`

After:

`My Workspace → Dashboard`

`My Workspace → Company KYC`

The previous nested Company KYC entry was removed. The existing `company-kyc` page remains a separate dashboard view selected by its own route; it is not rendered inside the Dashboard home section.

## Files changed

- `apps/web/dashboard.html`: added the sibling My Workspace tab and removed the nested duplicate.
- `tests/company-kyc-navigation.test.js`: added structural regression coverage.

## Verification

- Sibling navigation test: 2/2 PASS.
- Web parity: 32/32 PASS.
- Dashboard/wizard syntax checks: PASS.
- Dashboard and Company KYC are separate mutually exclusive page views: PASS by structural test.
- Localhost-only flag and mock-only restrictions preserved.

## Browser status

Authenticated browser verification was unavailable in this run. Manual confirmation remains: open My Workspace, select Dashboard, select Company KYC, switch back, refresh, and verify the selected company context and PAN-first locking.

No database, company, permission, provider, financial or subscription data was changed. Production automated KYC remains `NO-GO`.
