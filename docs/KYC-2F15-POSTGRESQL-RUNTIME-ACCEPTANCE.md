# KYC-2F.15 — PostgreSQL Runtime Acceptance

Status: `KYC-2F.15 PARTIAL — PERSISTENCE VERIFIED, CONCURRENCY/EXTENDED ACCEPTANCE REMAINS`

## Runtime environment

- Disposable Docker image: `postgres:17`
- Harness: `scripts/lib/kyc-postgres-acceptance-harness.mjs`
- Runtime role: disposable restricted KYC runtime role
- Production, guarded accounting database and existing containers: not accessed
- Container cleanup: completed by the harness

The first attempt was blocked by Docker named-pipe permissions. The same runner was then executed with Docker access and completed successfully. No production or existing database was used.

## Results

The focused KYC-2F.14 runtime runner executed 7/7 checks successfully:

| Check | Result |
|---|---|
| Initial current state | PASS |
| Approval persists `verified` and decision pointer | PASS |
| Historical approval survives invalidation | PASS |
| Evidence invalidation moves state to `reevaluation_required` | PASS |
| Unauthorized cross-company invalidation denied | PASS |
| Restoration requires new evidence and creates a new decision | PASS |
| Company isolation and Company B unaffected | PASS |
| Provider-event rollback leaves no event | PASS |

Overall focused runtime result: **7 PASS / 0 FAIL / 0 BLOCKED**.

## Acceptance boundaries

This run proves the new persisted projection, atomic invalidation path, restoration path and rollback checkpoint against disposable PostgreSQL. It does not yet prove the complete KYC-2F.15 matrix:

- Independent concurrent invalidation/finalization orderings: not executed.
- Full D07 acceptance: remains BLOCKED.
- Full D08 failure-injection matrix: remains BLOCKED; only provider-event rollback was exercised here.
- Full D10 persisted transition matrix: remains BLOCKED.
- Live Dashboard/API feature-gate integration: not executed.
- Production retention/provider policy: not approved.

## Files changed

- `database/fixtures/kyc-2c-postgres.sql`
- `apps/api/src/kyc-persistence-service.js`
- `tests/kyc-persistence-service.test.js`
- `scripts/kyc-2f14-runtime-acceptance.mjs`
- `docs/KYC-2F14-POSTGRESQL-VERIFICATION-STATE.md`

## Regression results

- KYC lifecycle and persistence focused tests: 12/12 PASS.
- Node syntax validation: PASS.
- `git diff --check`: PASS.
- Canonical 45-case matrix: unchanged at 21 PASS / 0 FAIL / 24 BLOCKED.

Production automated KYC remains NO-GO. No production migration was registered, and no live feature gate or Dashboard route was changed.
