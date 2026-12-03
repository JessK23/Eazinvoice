# EazInvoice — KYC-2F.27F Automatic PostgreSQL KYC Repository Initialization

## Result

**KYC-2F.27F PASS — automatic repository initialization wired; isolated runtime acceptance remains pending.**

Production automated KYC remains **NO-GO**.

## Implementation

`createServer()` now initializes the authoritative KYC persistence service automatically when PostgreSQL storage is configured:

- reuses the existing singleton pool from `postgres.js`;
- creates `createKycPersistenceService({ pool })`;
- allows an explicitly injected repository to take precedence in tests;
- does not create migrations, databases, roles, or schema changes;
- does not initialize a PostgreSQL connection for non-PostgreSQL/local test servers.

The initialized repository is passed to all previously integrated paid-feature gate paths.

## Verification

- Persistence and policy-focused tests: **14/14 PASS**.
- `node --check apps/api/src/server.js` — PASS.
- `git diff --check` — no whitespace errors.

## Remaining acceptance gate

KYC-2F.27G still requires explicit authorization for a disposable PostgreSQL 17 environment. That runtime phase must verify company-scoped authoritative snapshots, restricted roles, evidence and consent invalidation, manual-decision rejection, and successful automated-provider eligibility through the actual application gate.

No database, migration, provider, permission, subscription, financial record, or production configuration was changed.

## Files changed

- `apps/api/src/server.js`
- `tests/manual-kyc-approval-policy.test.js`
- `docs/KYC-2F.27F-AUTOMATIC-POSTGRES-KYC-REPOSITORY.md`
