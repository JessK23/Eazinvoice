# KYC-2F.20 — D01/D02 Authorization and RLS Acceptance

Status: `KYC-2F.20 PARTIAL — AUTHORIZATION OR RLS ASSERTIONS REMAIN`

## Standalone runtime results

Using the authentic disposable identity migration chain and restricted KYC runtime role:

- D01 trusted authorization: **6/6 PASS**.
- D02 application/RLS assertions: **5/5 executable PASS**.
- D02 full identity-RLS equivalence: **BLOCKED**; the verified disposable identity chain does not include the later production identity-RLS migrations required for that assertion.

Verified D01 behaviors include explicit company selection, active membership, missing/unauthorized company denial, spoofed caller claims, missing membership and cross-company authorization failure.

Verified D02 behaviors include authorized restricted reads, cross-company read isolation, missing-context denial, cross-company write denial and application authorization before persistence.

## Canonical integration

The canonical runner was updated to invoke the D01/D02 suite and remove D01 from its static blocked list. The standalone D01/D02 runner passed its executable assertions, but the complete canonical orchestration did not emit its final summary after spawning nested disposable suites. Canonical promotion is therefore not claimed.

The previous verified canonical baseline remains the safe reported baseline until the nested-suite orchestration is repaired and rerun successfully.

## Remaining blockers

- D02 later identity-RLS migration/permission equivalence.
- Canonical runner nested Docker execution and final-summary reliability.
- D09 company-scoped compliance authorization remains separate.

## Safety

No production identity/KYC migrations, live routes, subscriptions, ledgers or Phase 3E.2K resources were changed. Production automated KYC remains NO-GO.

## Files changed

- `scripts/kyc-2f20-d01-d02-acceptance.mjs`
- `scripts/kyc-postgres-security-acceptance.mjs`
- `docs/KYC-2F20-D01-D02-AUTHORIZATION-RLS-ACCEPTANCE.md`
