# KYC-2F.16 — Extended PostgreSQL Security Acceptance

Status: `KYC-2F.16 PARTIAL — VERIFIED ASSERTIONS, REMAINING GAPS`

## Runtime result

The focused runner `scripts/kyc-2f16-runtime-acceptance.mjs` executed against a fresh disposable `postgres:17` container using the existing KYC harness. The container was removed by the harness after execution; no existing containers, production databases or guarded accounting databases were used.

| Assertion | Result |
|---|---|
| Evidence invalidation serializes with case state and preserves history | PASS |
| Cross-company current-state isolation | PASS |
| Rollback after evidence invalidation | PASS |
| Rollback after decision insertion | PASS |
| Late callback cannot reopen a closed case | PASS |

Focused result: **5 PASS / 0 FAIL**.

## Remaining blocked acceptance

- D07 independent-connection concurrent ordering tests: BLOCKED. The focused runner verifies transaction locking and serialized outcomes but does not yet coordinate two independent transactions through both commit orderings.
- D08 complete failure-injection matrix: BLOCKED. Only evidence-invalidation and decision-insertion rollback points were executed; provider-event and current-state stages remain to be covered end-to-end.
- D10 complete persisted transition matrix: BLOCKED. Closed callback rejection was verified, but submission, pending, rejection, exception, replay, contradiction and unauthorized-transition cases were not all executed by this runner.

These results do not promote D07, D08 or D10 in the canonical matrix.

## Regression status

- Existing KYC-2F.14 runtime foundation: previously 7/7 PASS.
- Focused KYC tests: previously 12/12 PASS.
- Canonical matrix: unchanged at 21 PASS / 0 FAIL / 24 BLOCKED.
- Production Dashboard/API: unchanged and inactive.

## Files changed

- `apps/api/src/kyc-persistence-service.js` — test-only failure-injection checkpoints.
- `scripts/kyc-2f16-runtime-acceptance.mjs` — disposable runtime assertions.
- `docs/KYC-2F16-EXTENDED-POSTGRESQL-SECURITY-ACCEPTANCE.md` — this report.

Production automated KYC remains NO-GO.
