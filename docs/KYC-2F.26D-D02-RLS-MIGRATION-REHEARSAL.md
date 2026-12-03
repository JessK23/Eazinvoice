# KYC-2F.26D — D02 Identity RLS Migration Rehearsal

## Overall status

- Environment provisioning: **PASS**
- Migration rehearsal: **PARTIAL**
- D02 identity-RLS acceptance: **BLOCKED**
- Production automated KYC: **NO-GO**

## Rehearsal environment

Created only the explicitly authorized local database:

```text
eazinvoice_kyc_rls_rehearsal
```

The original `eazinvoice` database and retained `eazinvoice_kyc_test` database were not reset or modified. No new PostgreSQL role was created and no existing role or privilege was changed.

## Migration results

The following migrations executed successfully in the rehearsal database:

```text
001  PASS
003  PASS
004  PASS
005  PASS
006_business_audit_events  PASS
006_compliance_engine_foundation  PASS
011  PASS
012  PASS
022  PASS
025  PASS
```

Post-rehearsal read-only checks:

- Migration records: 10
- Public RLS tables: 19
- FORCE RLS tables: 19
- Public policies: 19
- Target database identity: confirmed as `eazinvoice_kyc_rls_rehearsal`

## Stop condition at migration 032

Migration 032 was not applied. It contains `CREATE ROLE` for `eazinvoice_tenant_runtime` and `eazinvoice_tenant_broker`, plus grants, revokes, ownership changes and capability-based policies. Neither required role existed before the rehearsal, and creating them or modifying privileges was not authorized.

The execution therefore stopped safely before the unauthorized operation. D02 restricted-role acceptance could not run because the capability runtime/broker boundary was not available.

## D02 results

No D02 case was promoted. The following remain blocked:

- authorized business-context access through the 032 capability path;
- missing, invalid, expired and revoked capability denial;
- restricted runtime-role access;
- capability-scoped cross-company read/write denial;
- FORCE RLS acceptance using the intended runtime role;
- rollback and company-attributed audit assertions.

The prior identity baseline remains **9 PASS / 0 FAIL / 2 BLOCKED**. This rehearsal does not change that canonical result.

## Business identity and online-KYC policy

The rehearsal preserved the canonical `business_id` architecture and did not copy real business or financial data. No provider was activated.

The final online-verification policy remains compatible with the database design, but existing manual KYC review paths were not removed or changed. They remain a separate policy-alignment blocker. The relevant paths include `/admin/kyc-review` in `apps/api/src/server.js`, client support in `apps/api/src/client.js`, and administrative UI in `apps/web/admin.js`.

Under the approved policy, these paths must not authorize KYC approval or override failed, pending, expired or unverifiable online checks. That work belongs to KYC-2F.27A.

## Protected-resource verification

- No production Render connection.
- No original database writes.
- No retained test database reset.
- No new role creation.
- No `BYPASSRLS` grant.
- No live provider activation.
- No financial, subscription, authentication or ownership changes.

## Files changed

- `scripts/kyc-2f26d-rehearsal.mjs` — controlled rehearsal runner.
- `docs/KYC-2F.26D-D02-RLS-MIGRATION-REHEARSAL.md` — this report.

## Next authorization required

To complete D02, explicitly authorize the minimum role operations required by migration 032, specifically creation/configuration of `eazinvoice_tenant_runtime` and `eazinvoice_tenant_broker` in this disposable database only. Without that authorization, D02 remains blocked.
