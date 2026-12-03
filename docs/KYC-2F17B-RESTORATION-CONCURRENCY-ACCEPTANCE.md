# KYC-2F.17B — Restoration and Invalidation Concurrency

Status: `KYC-2F.17B PARTIAL — RESTORATION ASSERTIONS REMAIN`

## Runtime environment

The runner used a fresh disposable `postgres:17` container, separate runtime connections and the existing internal checkpoint seam. The container was cleaned up after execution; no production or existing guarded database was accessed.

## Results

| Scenario | Result |
|---|---|
| Invalidation commits before restoration | PASS — restoration rejected invalidated replacement evidence; state remained `reevaluation_required` |
| Restoration commits before invalidation | PASS — new decision remained immutable; current state returned to `reevaluation_required` |
| Company B unaffected | PASS |

Focused result: **3 PASS / 0 FAIL**.

The persisted checks used independent reads for current state, current decision pointer and historical decision count.

## Remaining D07 gap

Simultaneous restoration/invalidation contention without forcing either ordering remains BLOCKED. The two deterministic orderings now pass, but D07 is not promoted until the complete approved assertion set—including this uncontrolled contention case—is executed.

Canonical status remains **21 PASS / 0 FAIL / 24 BLOCKED**.

## Regression and safety

- No production migrations, API routes, Dashboard, subscription or financial changes.
- D08 and D10 remain separate.
- Production automated KYC remains NO-GO.

## Files changed

- `scripts/kyc-2f17b-restoration-acceptance.mjs`
- `docs/KYC-2F17B-RESTORATION-CONCURRENCY-ACCEPTANCE.md`
