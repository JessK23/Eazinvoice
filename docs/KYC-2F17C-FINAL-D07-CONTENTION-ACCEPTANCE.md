# KYC-2F.17C — Final D07 Contention Acceptance

Status: `KYC-2F.17C D07 FULL ACCEPTANCE PASS — ISOLATED ONLY`

## Runtime execution

The runner used a fresh disposable `postgres:17` container, the existing KYC harness, separate pooled PostgreSQL clients and a transaction-ready start barrier. No arbitrary sleep was used to establish contention. The disposable container was removed after execution.

## Results

Three repeated restoration/invalidation operations were released together without forcing a winner:

| Assertion | Result |
|---|---|
| Contention attempt 1 | PASS |
| Contention attempt 2 | PASS |
| Contention attempt 3 | PASS |
| Company B unaffected | PASS |

Overall: **4 PASS / 0 FAIL**.

Each attempt independently verified that:

- at least one operation completed successfully;
- no invalidated replacement evidence supported `verified`;
- the current decision pointer remained valid;
- immutable historical decisions remained present;
- replacement evidence was invalidated;
- Company B's own verification state remained `not_started`.

The earlier KYC-2F.17, 2F.17A and 2F.17B runs supplied the deterministic ordering, lock serialization, idempotency and restoration-race evidence. Together, these satisfy the isolated D07 assertion set.

## Canonical status

D07 is now fully evidenced in disposable PostgreSQL. The canonical runner and 45-case registry were not modified in this phase, so the reported baseline remains **21 PASS / 0 FAIL / 24 BLOCKED** until canonical case accounting is explicitly updated and rerun.

## Regression and safety

- No production migration, Dashboard/API route, subscription, entitlement or financial record changed.
- D08 and D10 remain separate blocked requirements.
- Production automated KYC remains NO-GO.

## Files changed

- `apps/api/src/kyc-persistence-service.js` — internal test checkpoint seam.
- `scripts/lib/kyc-postgres-acceptance-harness.mjs` — checkpoint injection for disposable tests.
- `scripts/kyc-2f17c-contention-acceptance.mjs` — repeated uncontrolled contention runner.
- `docs/KYC-2F17C-FINAL-D07-CONTENTION-ACCEPTANCE.md`
