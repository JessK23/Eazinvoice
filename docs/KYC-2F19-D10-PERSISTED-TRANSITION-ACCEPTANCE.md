# KYC-2F.19 — D10 Persisted State-Transition Acceptance

Status: `KYC-2F.19 D10 CANONICAL PASS — ISOLATED ONLY`

## D10 runtime result

The disposable PostgreSQL 17 D10 suite passed **10/10 assertions**:

- Approval requires valid consent and eligible evidence.
- Late callbacks cannot reopen closed cases.
- Evidence invalidation persists `reevaluation_required` and denies the feature gate.
- Restoration requires new evidence and a new immutable decision.
- Duplicate provider events are idempotent.
- Contradictory events are fail-closed.
- Cross-company transitions are denied.
- Rejected cases remain closed.
- Company B remains unaffected.
- Current verification and decision pointer remain consistent.

The contradictory-callback test correctly accepts `case_closed` as a fail-closed result for an already verified case.

## Canonical result

The repaired canonical runner executed D07, D08 and D10 through disposable PostgreSQL suite adapters. Result:

- **24 PASS**
- **0 FAIL**
- **21 BLOCKED**

D07 and D08 remained passing; D10 was promoted only after its executable suite passed. Exactly 45 canonical IDs were preserved.

## Remaining blockers

The remaining 21 cases are the previously identified authorization/compliance, application-workflow and provider/policy dependencies. Dashboard/API integration, production migrations and real provider activation remain disabled.

## Validation and safety

- Focused KYC tests: 12/12 PASS.
- Syntax validation: PASS.
- `git diff --check`: PASS.
- No production databases, routes, subscriptions, financial records or Phase 3E.2K resources were changed.

## Files changed

- `scripts/kyc-2f19-d10-acceptance.mjs`
- `scripts/kyc-postgres-security-acceptance.mjs`
- `docs/KYC-2F19-D10-PERSISTED-TRANSITION-ACCEPTANCE.md`

Production automated KYC remains NO-GO.
