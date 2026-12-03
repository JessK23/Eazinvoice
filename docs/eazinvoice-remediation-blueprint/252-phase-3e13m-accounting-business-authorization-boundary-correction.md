# Phase 3E.13M — Accounting Business Authorization Boundary Correction

## Scope

This package corrects the application authorization boundary exposed by Phase 3E.13L. Accounting requests must establish an authorized business workspace before they reach PostgreSQL accounting reads or writes. The existing `biz_9999` records were not modified or cleaned up.

## Correction

- `resolveRecordsWorkspaceAccess` now fails closed when a requested business identifier does not resolve to an existing business.
- Accounting API operations use a shared `resolveAccountingWorkspace` path.
- The shared path accepts `businessId` or legacy `companyId`, requires a resolved business, rejects mismatches, and forwards the canonical authorized business scope to the accounting service.
- Accounting write routes now include the requested business in the pre-write workspace authorization check.
- `business_id` remains the RLS and ledger ownership boundary. No RLS policy, database schema, ledger data, or migration state was changed.

## Security boundary

An unknown business such as `biz_9999` is rejected before accounting service delegation or initialization. A permitted owned business such as `biz_0018` resolves successfully. Existing unauthorized records under `biz_9999` remain untouched pending a separately authorized cleanup decision.

## Verification

- `node --check apps/api/src/index.js` — passed
- `node --check apps/api/src/server.js` — passed
- `node --test tests/accounting-scope-delegation.test.js` — passed
- `git diff --check` — passed (pre-existing line-ending warnings only)

The focused regression suite contains source-boundary checks plus behavioral coverage for unknown-business rejection and valid owned-business resolution.

## Explicit limitations

Live independent security acceptance against PostgreSQL has not been performed in this implementation phase. The existing `biz_9999` records remain unresolved and must not be described as removed. No fixture provisioning, Expense posting, cleanup, commit, push, or deployment was performed.

## Verdict

READY FOR INDEPENDENT ACCOUNTING BUSINESS AUTHORIZATION ACCEPTANCE
