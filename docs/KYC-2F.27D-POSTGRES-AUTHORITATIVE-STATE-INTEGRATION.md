# EazInvoice — KYC-2F.27D PostgreSQL Authoritative Verification-State Integration

## Result

**KYC-2F.27D PARTIAL — authoritative snapshot adapter implemented; live company-gate wiring and runtime acceptance remain.**

Production automated KYC remains **NO-GO**.

## Implemented

`createKycPersistenceService()` now exposes `getCompanyVerificationSnapshot(context)`. The query is executed inside the existing server-authorized transaction and is scoped by authenticated `userId` and selected `businessId`.

The snapshot requires and reports:

- current persisted verification state;
- current, non-invalidated, non-expired evidence;
- active, non-expired, non-withdrawn consent;
- current decision attribution by `AUTOMATED_SERVICE`;
- company and case identity.

Human/manual decisions are not reported as online-provider provenance. Legacy company `verified/approved` fields are not consulted by this PostgreSQL snapshot.

## Verification

- KYC persistence tests plus manual-approval policy tests: **13/13 PASS**.
- Syntax checks for persistence and profile-gating modules: PASS.
- `git diff --check`: no whitespace errors.

## Remaining blocker

The existing synchronous company feature-gate call sites still receive company records and do not yet invoke this asynchronous PostgreSQL snapshot for every request. Wiring that boundary requires a controlled async integration across subscription and other KYC-dependent routes, followed by disposable PostgreSQL runtime tests for:

- pending state;
- expired or invalidated evidence;
- withdrawn consent;
- human/manual decision attribution;
- successful automated-provider decision;
- cross-company and spoofed-business denial;
- reload and concurrent invalidation behavior.

Until that wiring and runtime evidence exist, the remediation must remain PARTIAL.

## Files changed

- `apps/api/src/kyc-persistence-service.js`
- `docs/KYC-2F.27D-POSTGRES-AUTHORITATIVE-STATE-INTEGRATION.md`

No migration, provider, production database, permission, subscription, or financial record was changed.
