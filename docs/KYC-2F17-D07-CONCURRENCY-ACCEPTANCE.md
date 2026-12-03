# KYC-2F.17 — D07 Concurrency Acceptance

Status: `KYC-2F.17 PARTIAL — CONCURRENCY ASSERTIONS REMAIN`

## Runtime environment

- Disposable Docker image: `postgres:17`
- Runner: `scripts/kyc-2f17-d07-acceptance.mjs`
- Existing KYC harness with separate runtime/admin pools
- Disposable container cleaned up after execution
- No production, guarded accounting database or existing container accessed

## Executed assertions

| Assertion | Result |
|---|---|
| Two independent PostgreSQL clients | PASS |
| Simultaneous finalization/invalidation produced a valid serialized outcome | PASS |
| Repeated invalidation was idempotent | PASS |
| Cross-company invalidation denied and ownership preserved | PASS |
| Advisory lock held across independent connections | PASS |

Runtime result: **5 PASS / 0 FAIL**.

## Remaining D07 blockers

The following required assertions remain blocked and were not represented as passes:

- Controlled invalidation-first ordering with finalization resumed afterward.
- Controlled finalization-first ordering with invalidation committed afterward.
- Restoration racing with invalidation of its replacement evidence.

The current service API owns each transaction internally, so the runner cannot pause and resume those operations at an authoritative synchronization point. The simultaneous test proves a valid serialized outcome, but it does not prove both deterministic commit orderings. A transaction-aware orchestration boundary is required before those cases can be accepted.

## Canonical status

The canonical matrix remains unchanged at **21 PASS / 0 FAIL / 24 BLOCKED**. D07 is not promoted because all approved assertions did not execute.

## Regression and safety

- No production migrations or routes changed.
- No Dashboard, subscriptions or financial records changed.
- D08 and D10 were not modified or promoted.
- Production automated KYC remains NO-GO.

## Files changed

- `scripts/kyc-2f17-d07-acceptance.mjs`
- `docs/KYC-2F17-D07-CONCURRENCY-ACCEPTANCE.md`
