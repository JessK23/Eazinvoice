# KYC-2F.22A — PostgreSQL Runtime and Isolation Acceptance

Status: `KYC-2F.22A PARTIAL — RUNTIME TESTS PASS, CANONICAL OR IDENTITY-RLS BLOCKED`

## Result

A fresh disposable PostgreSQL 17 environment executed the real KYC persistence service and the KYC-2F.21 orchestration layer. The temporary container was removed by the harness cleanup path. No production or guarded accounting database was used.

Runtime checks passed:

- PAN provider event and evidence persisted.
- Verified PAN unlocked the applicable GSTIN step.
- Company-scoped context was retained through persistence calls.
- Company B could not read Company A's case through the authorized persistence service.
- The workflow used the existing persistence service rather than a second KYC store.

Command:

```text
node scripts/kyc-2f22a-runtime-acceptance.mjs
```

The bounded runtime output was a sanitized PASS result with disposable PostgreSQL 17 and confirmed cleanup through the harness.

## Files changed

- `apps/api/src/kyc-company-orchestration.js` — corrected the persistence boundary to pass trusted authorization context directly and use persisted step progress.
- `apps/api/src/kyc-persistence-service.js` — added authorized persisted step-progress lookup from eligible evidence.
- `scripts/kyc-2f22a-runtime-acceptance.mjs` — disposable PostgreSQL workflow and company-isolation acceptance.
- `tests/kyc-company-orchestration.test.js` — persistence hand-off coverage remains included.

## Qualification

This run proves focused application authorization plus KYC-table persistence/RLS behavior in the disposable fixture. It does not prove full production-equivalent identity-RLS because the complete identity migration/role chain was not used by this focused run. It also does not update the canonical 45-case runner.

Focused KYC tests should be rerun after this change. Canonical status remains the last confirmed `24 PASS / 0 FAIL / 21 BLOCKED`; no D-series case is promoted here.

## Remaining blockers

- Full identity-RLS and suspended/removed membership acceptance require the authentic identity migration chain and restricted-role setup.
- Consent withdrawal, evidence expiry/invalidation, rollback injection and contradictory/late callback scenarios require additional runtime cases beyond this smoke acceptance.
- Canonical runner integration remains pending and must be bounded; a hang cannot be treated as PASS.
- Live Dashboard integration and real provider approval remain out of scope.

Production automated KYC remains `NO-GO`.
