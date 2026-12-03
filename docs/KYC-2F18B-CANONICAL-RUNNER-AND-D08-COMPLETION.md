# KYC-2F.18B — Canonical Runner and D08 Completion

Status: `KYC-2F.18B PARTIAL — CANONICAL INTEGRATION OR ASSERTIONS REMAIN`

## D08 runtime result

The expanded disposable PostgreSQL runner passed **16/16 checks**:

- All provider-event, evidence, decision and current-state rollback checkpoints.
- Before-commit rollback.
- Restoration rollback at decision/state/commit stages.
- Duplicate provider callback idempotency.
- Contradictory callback fail-closed handling.
- Late callback rejection after case closure.

Independent reads verified no unintended partial authoritative state after injected failures.

## Canonical runner root cause

`scripts/kyc-postgres-security-acceptance.mjs` currently places D07 and D08 in a hard-coded blocked list. Its shared harness section does not invoke the deterministic D07 runners or the complete D08 matrix. Therefore, standalone PASS results cannot yet be counted as canonical PASS results.

The canonical runner also requires a larger integration refactor to execute these suites in one disposable environment without duplicating case IDs or creating separate unmanaged containers. That reconciliation was not faked or completed here.

## Status

- D08 standalone runtime: 16/16 PASS.
- D07 standalone runtime evidence: complete through KYC-2F.17C.
- Canonical D07/D08 promotion: BLOCKED pending runner integration.
- Canonical matrix: unchanged at 21 PASS / 0 FAIL / 24 BLOCKED.
- D10: not changed.

## Files changed

- `apps/api/src/kyc-persistence-service.js`
- `scripts/kyc-2f18-d08-acceptance.mjs`
- `docs/KYC-2F18B-CANONICAL-RUNNER-AND-D08-COMPLETION.md`

No production routes, migrations, subscriptions, financial records or Phase 3E.2K resources were modified. Production automated KYC remains NO-GO.
