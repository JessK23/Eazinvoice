# KYC-2F.26N — Final Canonical D02 Live Acceptance

## Official result

**D02 identity-RLS acceptance: PASS**

All 11 canonical D02 assertions executed against real PostgreSQL 17 in an independently isolated Docker cluster:

- PASS: 11
- FAIL: 0
- BLOCKED: 0
- Runner exit code: 0

## Isolated environment

- Container: `eazinvoice-kyc-d02-final-20261104d`
- PostgreSQL image: `postgres:17`
- Database: `eazinvoice_kyc_d02_final`
- Loopback port: 56124
- Cluster identity: recorded and matched by the explicit-target adapter
- Runtime role: `eazinvoice_tenant_runtime`
- Broker role: `eazinvoice_tenant_broker`
- Storage: disposable container-local storage; no protected volume mounted

Both application roles were verified as non-superuser, `NOBYPASSRLS`, `NOCREATEDB`, `NOCREATEROLE`, `NOINHERIT`, and `NOREPLICATION`.

## Migration results

All authorized migrations completed:

```text
001  PASS
003  PASS
004  PASS
005  PASS
006_business_audit_events        PASS
006_compliance_engine_foundation PASS
011  PASS
012  PASS
022  PASS
025  PASS
032  PASS
```

Migration 032 created only the two approved application roles and configured the capability functions, role grants, revocations and RLS policies.

## Canonical assertion results

| ID | Result | Evidence |
|---|---|---|
| A01 | PASS | Authorized Company A access |
| A02 | PASS | Cross-company read isolation |
| A04 | PASS | Authorized company-scoped consent write |
| A05 | PASS | Company B visibility denied |
| A15 | PASS | Missing context denied |
| C01 | PASS | Provider event write |
| C02 | PASS | Duplicate event rejected; expected duplicate SQLSTATE preserved |
| D05 | PASS | Decision update denied by append-only protection; SQLSTATE `42501` |
| D06 | PASS | Decision delete denied; SQLSTATE `42501` |
| E01 | PASS | Evidence write with expiry |
| E03 | PASS | Evidence retention metadata |

The first live attempt identified an incomplete synthetic D05 fixture because no decision row existed. The fixture was corrected by seeding one synthetic decision; the assertion then passed. No application defect was established.

## Regression results

- Adapter, executor, assertion and runner tests: **12/12 PASS**
- Syntax checks: PASS
- `git diff --check`: PASS; existing line-ending warnings only

## Cleanup

The disposable container was removed after evidence capture. A follow-up Docker query confirmed that the container no longer exists.

No original local PostgreSQL database, retained KYC database, rehearsal database, production Render database, Supabase configuration or application environment was accessed or modified.

## Updated identity acceptance

D02 identity-table RLS is now supported by canonical runtime evidence and may be promoted. The remaining D09 compliance-policy blocker remains separate and is not promoted by this result. The prior 9 PASS / 0 FAIL / 2 BLOCKED identity position therefore becomes **10 PASS / 0 FAIL / 1 BLOCKED**, subject to the project’s canonical registry update.

## Remaining blockers

- Existing manual KYC approval and override paths require the separate KYC-2F.27A policy-alignment phase.
- Live DigiLocker, PAN, GSTIN, MCA and Udyam providers remain unapproved and unconnected.
- Production automated KYC remains **NO-GO**.
