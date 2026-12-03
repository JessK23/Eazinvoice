# KYC-2F.18C — Canonical D07/D08 Integration

Status: `KYC-2F.18C D07/D08 CANONICAL PASS — ISOLATED ONLY`

## Root cause

The canonical runner assigned D07 and D08 `BLOCKED` in a static list and never invoked the executable standalone suites. Its C07/C08 fixtures also lacked eligible evidence, which became visible after the evidence-validity guard correctly rejected approval.

## Integration implemented

- Added a structured child-suite adapter to the canonical runner.
- D07 now invokes the deterministic ordering, restoration race and uncontrolled contention suites.
- D08 now invokes the complete disposable rollback/provider-event suite.
- Suite failures, blocked results and malformed output are not converted to PASS.
- Corrected canonical C07/C08 fixtures now include eligible evidence.
- Preserved exactly 45 canonical IDs.

## Canonical runtime result

The full canonical runner executed against disposable PostgreSQL and reported:

- **23 PASS**
- **0 FAIL**
- **22 BLOCKED**

D07 and D08 both passed through the canonical runner. The remaining 22 cases remain blocked for their previously identified application, authorization, provider or policy dependencies.

## Regression/safety

- D07 standalone suite set: PASS.
- D08 standalone suite: PASS.
- Focused KYC tests: 12/12 PASS.
- No production migrations, Dashboard/API routes, subscriptions, financial records or Phase 3E.2K resources changed.
- D10 remains untouched and blocked.
- Production automated KYC remains NO-GO.

## Files changed

- `scripts/kyc-postgres-security-acceptance.mjs`
- `scripts/kyc-2f17a-deterministic-acceptance.mjs`
- `scripts/kyc-2f17b-restoration-acceptance.mjs`
- `scripts/kyc-2f18-d08-acceptance.mjs`
- `docs/KYC-2F18C-CANONICAL-D07-D08-INTEGRATION.md`
