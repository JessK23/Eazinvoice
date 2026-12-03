# EazInvoice — KYC-2F.27B Manual Approval Bypass Remediation

## Result

**KYC-2F.27B PARTIAL — manual approval path blocked; broader gate reconciliation remains.**

Production automated KYC remains **NO-GO**.

## Changes made

- `PATCH /admin/kyc-review/:companyId?action=approve` now returns HTTP 403 with `ONLINE_VERIFICATION_REQUIRED`.
- The route no longer defaults an omitted action to approval.
- Unsupported actions return HTTP 400 with `UNSUPPORTED_KYC_REVIEW_ACTION`.
- Manual rejection still requires a non-empty reason and does not grant verification.
- The admin UI no longer renders or invokes a manual Approve action.
- The UI states that approval is automatic only after successful authoritative online verification.

## Verification

Passed:

- `node --test tests/manual-kyc-approval-policy.test.js` — 3/3.
- `node --check apps/api/src/server.js`.
- `node --check apps/web/admin.js`.
- `git diff --check` — no whitespace errors.

The focused tests verify the API fail-closed guard, absence of the UI approval affordance, and explicit rejection of unsupported actions.

## Remaining work

The existing API suite contains legacy tests that intentionally call manual approval and assert `verified/approved` results. Those tests now represent prohibited behavior and must be rewritten to assert `403 ONLINE_VERIFICATION_REQUIRED`, while their downstream subscription scenarios must use an authoritative online-verification fixture.

The next security pass must also verify every backend KYC-dependent gate against authoritative current verification state and provenance, rather than mutable legacy status alone. No live provider integration, migration, database update, permission grant, or deployment was performed here.

## Files changed

- `apps/api/src/server.js`
- `apps/web/admin.js`
- `tests/manual-kyc-approval-policy.test.js`
- `docs/KYC-2F.27B-MANUAL-APPROVAL-BYPASS-REMEDIATION.md`
