# KYC-2F.20A — Canonical Runner Recovery and Identity-RLS Dependency

Status: `KYC-2F.20A PARTIAL — CANONICAL RUNNER ORCHESTRATION REMAINS BLOCKED`

## Findings

- The standalone authentic D01/D02 suite executes 11 assertions successfully.
- D01 trusted authorization is supported by the existing identity repository and active membership checks.
- D02 application/RLS checks pass for the disposable KYC runtime role.
- Full production-equivalent identity-RLS remains blocked because the later identity-RLS migration set has not been safely incorporated into the disposable chain.

## Runner recovery attempt

The canonical runner was changed to use an authentic shared harness and to execute D01 directly rather than spawning a nested authentic-identity Docker suite. It still terminates after initializing the first disposable runner environment without emitting its final JSON matrix summary. Consequently, canonical totals were not recalculated and no D01/D02 case was promoted.

## Safe status

The last confirmed canonical baseline remains **24 PASS / 0 FAIL / 21 BLOCKED**. D01 and D02 remain unpromoted until the runner emits a complete 45-case result. D02 additionally requires the identity-RLS dependency assessment.

## Files changed

- `scripts/kyc-2f20-d01-d02-acceptance.mjs`
- `scripts/kyc-postgres-security-acceptance.mjs`
- `docs/KYC-2F20A-CANONICAL-RUNNER-RECOVERY.md`

No production database, migration, route, subscription, ledger or Phase 3E.2K resource was changed. Production automated KYC remains NO-GO.
