# KYC-2F.17A — Deterministic D07 Acceptance

Status: `KYC-2F.17A PARTIAL — ORDERING ASSERTIONS REMAIN`

## Test seam

The persistence service now accepts an internal `testCheckpoint` option. It is supplied only when constructing the disposable acceptance service, is disabled by default, and is not part of any API request contract. Checkpoints occur after transaction-local authorization setup and before finalization, invalidation or restoration lock acquisition. This preserves the real transaction owner and advisory-lock behavior while allowing bounded test synchronization.

## Runtime results

The deterministic runner used independent PostgreSQL clients against a fresh disposable `postgres:17` container:

| Scenario | Result |
|---|---|
| Invalidation commits before finalization | PASS after correction |
| Finalization commits before invalidation | PASS |
| Company isolation | PASS |
| Restoration versus invalidation race | BLOCKED; separate restoration orchestration remains unimplemented |

The first invalidation-first run exposed a genuine defect: finalization checked consent but did not verify current eligible evidence. `finalizeDecision()` now rejects approval with `evidence_invalid` when no non-invalidated, non-expired evidence exists. The corrected ordering test passed.

## Existing D07 evidence retained

Earlier runtime acceptance also established independent connections, advisory-lock serialization, repeated-invalidation idempotency, simultaneous contention and cross-company isolation. These were not counted again as new cases.

## Canonical status

D07 remains BLOCKED because the restoration/invalidation race has not been fully exercised. The canonical matrix remains **21 PASS / 0 FAIL / 24 BLOCKED**.

## Regression and safety

- Focused KYC tests: 12/12 PASS after the correction.
- No production migrations, routes, Dashboard, subscriptions or financial records changed.
- D08 and D10 remain separate workstreams.
- Production automated KYC remains NO-GO.

## Files changed

- `apps/api/src/kyc-persistence-service.js`
- `scripts/lib/kyc-postgres-acceptance-harness.mjs`
- `scripts/kyc-2f17a-deterministic-acceptance.mjs`
- `docs/KYC-2F17A-DETERMINISTIC-D07-ACCEPTANCE.md`
