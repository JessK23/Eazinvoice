# KYC-2F.18 — D07 Reconciliation and D08 Atomicity

Status: `KYC-2F.18 PARTIAL — D07 EVIDENCE COMPLETE, D08 GAPS REMAIN`

## D07 reconciliation

The D07 evidence from KYC-2F.17 through KYC-2F.17C covers controlled orderings, restoration races, uncontrolled contention, advisory-lock serialization, immutable history, invalid-evidence rejection and company isolation. The canonical runner still contains D07 in its blocked list and was not modified in this phase; therefore canonical D07 remains unpromoted.

## D08 runtime results

The disposable PostgreSQL 17 rollback runner executed eight applicable checkpoints:

| Checkpoint | Result |
|---|---|
| Before provider event | PASS |
| After provider event | PASS |
| Before evidence write | PASS |
| After evidence write | PASS |
| Before decision insertion | PASS |
| After decision insertion | PASS |
| Before current-state update | PASS |
| After current-state update | PASS |

Result: **8 PASS / 0 FAIL**. Independent admin reads confirmed that no injected transaction left partial rows.

The first run exposed a missing post-insert checkpoint in `recordProviderEvent()`. That test-only checkpoint was added; the corrected matrix passed.

## Remaining D08 gaps

- Before-commit checkpoint: not implemented.
- Restoration rollback matrix: not executed.
- Contradictory/replayed provider-event rollback: not executed.
- Successful control transactions and complete canonical D08 mapping: pending.

## Canonical status

The 45-case registry remains unchanged at **21 PASS / 0 FAIL / 24 BLOCKED**. No D07 or D08 promotion was made based solely on standalone runners.

## Files changed

- `apps/api/src/kyc-persistence-service.js`
- `scripts/kyc-2f18-d08-acceptance.mjs`
- `docs/KYC-2F18-D07-RECONCILIATION-AND-D08-ATOMICITY.md`

No production routes, migrations, subscriptions, financial records or Phase 3E.2K resources were changed. Production automated KYC remains NO-GO.
