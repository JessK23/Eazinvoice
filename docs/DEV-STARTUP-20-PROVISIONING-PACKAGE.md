# DEV-STARTUP-20 — Secure Development Database Provisioning Package

Preparation only. This package does not create a database, role, grant, or credential and does not execute migrations.

## Proposed isolated target

Use a separately approved development database and explicit host, port, database owner, and PostgreSQL 17 version. Do not reuse `eazinvoice_test` or any existing database without a separate disposal decision.

## Connection boundaries

| Boundary | Role | Purpose |
|---|---|---|
| Startup read | `eazinvoice_startup_read` | Connection/schema-ledger validation only |
| Tenant runtime | `eazinvoice_tenant_runtime` | Capability- and company-scoped tenant operations |
| Global state | `eazinvoice_global_state_service` | State documents only |
| Session | `eazinvoice_session_lifecycle` | Session lifecycle only |
| Security audit | `eazinvoice_global_security_audit_writer` | Append-only global audit writes |
| Provisioning | `eazinvoice_provisioner` | Approved company bootstrap function only |
| Tenant broker | `eazinvoice_tenant_broker` | Capability issuance/lookup boundary |
| KYC | `eazinvoice_kyc_authority` | Only after the separate KYC authority contract is approved |

The startup-read role is deliberately not a universal application role. Migration `053_startup_read_role.sql` requires the role to be pre-provisioned and grants only database CONNECT, schema USAGE, and migration-ledger SELECT after revoking object privileges from that role.

Migration 053 also fails closed when the `public` role has tenant-table data privileges, `PUBLIC CREATE` remains enabled on `public`, or `PUBLIC` can write the migration ledger. It does not revoke those privileges because that would affect unrelated services; an operator must remediate them separately.

## Tenant-runtime findings

Migration 032 establishes the tenant runtime/broker roles and applies FORCE RLS to the tables it covers. Migrations 033, 041, 042, and 044 add later table-specific grants or structures. This is not evidence that every repository operation is safe: the application still requires live verification of table grants, sequence privileges, capability functions, transaction-local company context, and cross-company denial. No blanket grant is proposed.

Global-state, session, audit, provisioning, broker, and KYC paths remain separate. A missing or identity-mismatched dependency must make startup or the operation unavailable; no `DATABASE_URL` or superuser fallback is permitted.

## Future read-only preflight

The offline contract in `apps/api/src/postgres-development-preflight.js` is intended to be backed by a future separately authorized live adapter. It must verify exact host/port/database/owner/version, role identity and attributes, memberships, migration ledger, RLS/FORCE RLS, table/function privileges, and PUBLIC grants. Any mismatch stops the run. It must never repair, migrate, or select another database.

## Readiness contract

- Liveness: process and HTTP listener are alive.
- Startup-readiness: startup-read pool identity and required ledger visibility are verified.
- Global-state readiness: the dedicated global-state role is verified.
- Tenant-runtime readiness: tenant role, capability boundary, company context, and live RLS checks are verified.
- Financial readiness: required accounting schema and financial integrity checks are verified.
- Full readiness: all required boundaries above are verified; listener startup alone is never sufficient.

The existing diagnostic server is process-level only and must not report full application readiness.

## Environment integration status

`EAZINVOICE_GLOBAL_STATE_DATABASE_URL` is consumed by `secure-startup.js` and is role-verified. The startup-read, tenant-runtime, session, audit, provisioning, broker, and KYC URL names in `.env.secure-development.example` document the intended future injection boundaries; they are not currently auto-loaded into pools. No raw URL is a substitute for verified pool injection, and `DATABASE_URL` remains forbidden for secure startup.

## Future authorized sequence

1. Approve a disposable target and credentials separately.
2. Create the isolated database and roles with an operator-reviewed script.
3. Apply the approved migration chain in order.
4. Run the live identity/grant/RLS preflight.
5. Inject distinct startup-read, tenant-runtime, and specialized pools.
6. Run negative cross-company and privilege tests.
7. Start the full API only after all readiness boundaries pass.

Any failed step preserves evidence and stops without retry or automatic repair.
