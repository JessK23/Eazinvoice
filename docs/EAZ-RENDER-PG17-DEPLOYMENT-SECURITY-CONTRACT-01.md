# EazInvoice — Render PostgreSQL 17 Deployment Security Contract

## Status and evidence model

This is an implementation contract, not deployment approval. `CONFIRMED` means
source-verified; `PROPOSED` means design; `UNVERIFIED` requires Render or live
PostgreSQL evidence; `BLOCKED` means execution cannot proceed safely.

## Four-environment model

| Environment | Endpoint/data | Runtime identities | Migration authority | Required behavior |
|---|---|---|---|---|
| Local development | Dedicated local PG17; no production data | Startup-read, tenant-runtime, global-state and specialized roles | Separately authorized local migrator | Fail closed on missing identity/configuration; never fall back to production. |
| Automated testing | Disposable/dedicated isolated PG17 | Test-specific credentials and approved restricted roles | Disposable-target authority only | Destructive tests allowed only on explicitly approved disposable targets. |
| Render staging | Separate Render PG17 database; exact endpoint unverified | Staging-specific credentials and roles | Separate staging migration authority | Must prove managed-role compatibility, TLS, RLS and rollback behavior. |
| Render production | Render-managed PG17; exact settings unverified | Production-only restricted identities | Explicit production release migration authority | No staging/local credentials, no automatic repair, strict readiness gates. |

Credentials, evidence and database names must never cross environments.

## Connection contract

`apps/api/src/secure-startup.js:29-77,86-120` constructs separate pools for
startup-read, tenant-runtime and global-state, rejects `DATABASE_URL`, rejects
the `postgres` user and validates restricted role attributes. This separation
is **CONFIRMED** and must remain.

`apps/api/src/postgres.js:12-18,62-82` still exposes legacy `DATABASE_URL`
consumers. Retain it only for explicitly invoked legacy tools; secure API
startup must never import or fall back to it.

Each connection must validate after authentication: server major version 17,
expected database, expected endpoint/host policy, `session_user`,
`current_user`, role attributes, memberships, required privileges and TLS
state. Hostname alone is not server identity proof; combine endpoint allowlists,
database identity and certificate verification.

## Environment-variable contract

| Variable | Purpose/role | Runtime policy |
|---|---|---|
| `DATABASE_URL` | Legacy tools or separately controlled migration adapter | Never secure API runtime; explicit target and environment guard required. |
| `EAZINVOICE_STARTUP_READ_DATABASE_URL` | `eazinvoice_startup_read` schema/ledger reads | Required secure startup; read-only, no tenant data. |
| `EAZINVOICE_TENANT_RUNTIME_DATABASE_URL` | `eazinvoice_tenant_runtime` | Required for tenant runtime; FORCE RLS and capability context required. |
| `EAZINVOICE_GLOBAL_STATE_DATABASE_URL` | `eazinvoice_global_state_service` | Separate global-state boundary only. |
| `EAZINVOICE_SESSION_DATABASE_URL` | Session lifecycle role | Separate pool and permissions. |
| `EAZINVOICE_SECURITY_AUDIT_DATABASE_URL` | Audit writer role | Separate append-only boundary. |
| `EAZINVOICE_PROVISIONING_DATABASE_URL` | Provisioning role | Never exposed to ordinary API runtime. |
| `EAZINVOICE_AUTHORIZER_DATABASE_URL` | Authorization tooling | Explicitly scoped; no automatic fallback. |
| `BROKER_DATABASE_URL`, `RUNTIME_DATABASE_URL` | Acceptance harness role connections | Test-only/disposable unless separately approved. |
| `PG*`, `POSTGRES_*`, `EAZINVOICE_POSTGRES_*` | Client/TLS/timeouts | Reject or explicitly validate connection-affecting ambient values. |

Proposed migration connection: `EAZINVOICE_MIGRATION_DATABASE_URL`, supplied
only to a separate migration job. This is **PROPOSED** and requires approval.

## TLS and identity

Production must require TLS with certificate-chain and hostname verification,
an approved CA/trust configuration where Render requires one, and no insecure
fallback. Current `apps/api/src/postgres.js:45-49` makes TLS conditional, so
this is an implementation gap. Render's exact certificate model is
**UNVERIFIED** and must be confirmed before implementation.

## Role boundaries

- `eazinvoice_startup_read`: LOGIN, restricted attributes, no memberships,
  schema usage and migration-ledger SELECT only.
- `eazinvoice_tenant_runtime`: LOGIN, no SUPERUSER/BYPASSRLS/CREATEDB/CREATEROLE/
  REPLICATION, company/capability-scoped operations under FORCE RLS.
- `eazinvoice_tenant_broker`: capability issuance/lookup only.
- `eazinvoice_global_state_service`: state documents only.
- Session, audit, provisioning, bootstrap-owner and KYC roles remain separate.
- Candidate roles 046–052 are not production-approved by inference.

No runtime identity may be database owner, superuser, BYPASSRLS or migration
authority. Direct, inherited and PUBLIC privileges must be inspected.

## Migration authority

The approved source scope is migrations 001–044 and 053; candidates 046–052 are
excluded unless separately approved. `scripts/render-predeploy.mjs:25-38`
currently uses `DATABASE_URL` and automatically runs migrations. Replace this
with a separately authorized, manifest-pinned migration stage. Normal startup
must never execute migrations.

Migration 027, 032, 034, 035 and 043 contain role, ownership, SECURITY DEFINER
or privilege operations. Render capability for these operations is
**UNVERIFIED**. A managed-database capability inventory is required before
provisioning.

## RLS and tenant isolation

Migrations 025, 027, 032, 033, 034, 038, 042 and 043 contain RLS/FORCE RLS
operations. `withPostgresTransaction()` in `apps/api/src/postgres.js` sets
company and capability context transaction-locally. Acceptance must prove
Company A/B denial, missing/expired capability rejection, pool reuse cleanup,
concurrency, forged context rejection and inter-company payments without
cross-company ledger visibility.

## Deployment and readiness gates

Liveness, application readiness, database readiness and security readiness are
separate. Missing configuration, wrong endpoint/database/role, TLS failure,
unexpected ledger/checksum, invalid privileges or missing FORCE RLS must block
readiness without exposing sensitive details.

GitHub commit/push and Render deployment each require separate approval.
No repository Render manifest was found in the audit; dashboard settings are
therefore unverified.

## Fail-closed rules

Stop on checksum drift, wrong environment, missing role, role mismatch,
unexpected ownership/membership, TLS failure, migration mismatch, schema drift,
insufficient authority, application-data access during inspection or any need
for privileged fallback. No automatic repair, retry, reset or production
database reset is permitted.
