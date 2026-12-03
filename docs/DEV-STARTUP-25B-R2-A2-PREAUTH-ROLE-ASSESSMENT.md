# DEV-STARTUP-25B-R2-A2 — Pre-Authorization Role Assessment

## Status

Source-only assessment. No role is approved for live inspection. No PostgreSQL,
PowerShell or application operation was performed.

## Reviewed baseline

The reviewed R3 preparation files remain unchanged:

| File | SHA-256 |
|---|---|
| `docs/dev-startup-25b-r2a-identity.sql` | `167E99912AE4D7A28FA9B987AD7F6D9325B2BFB78558FA1CC366F440CD40E901` |
| `docs/dev-startup-25b-r2a-inventory.sql` | `2D1D410634F39411D1AFD68922F787CF80B7927D39347C9AE794590FF7211EEF` |
| `docs/dev-startup-25b-r2a-inventory.ps1` | `9F444BCFE03DABB91FF828605BD6A4AEDA774D7312FB1D8ADA4920EDBF392BF4` |

## Source materials examined

- `database/migrations/027_company_bootstrap_authority.sql`
- `database/migrations/032_tenant_authorization_isolated_candidate.sql`
- `database/migrations/034_authoritative_sessions.sql`
- `database/migrations/035_global_security_audit.sql`
- `database/migrations/042_kyc_authoritative_verification.sql`
- `database/migrations/043_global_state_service_role.sql`
- `database/migrations/053_startup_read_role.sql`
- `docs/DEV-STARTUP-20-PROVISIONING-PACKAGE.md`
- `docs/secure-local-development.md`
- `docs/POSTGRESQL_ARCHITECTURE_RECONCILIATION_2026-10-31.md`
- `apps/api/src/postgres-development-preflight.js`
- `apps/api/src/secure-startup.js`

## Candidate comparison

| Role | Source-derived purpose | Source expectations | Suitability | Required live verification |
|---|---|---|---|---|
| `eazinvoice_startup_read` | Read-only startup/schema-ledger validation | LOGIN, NOINHERIT, NOREPLICATION; no memberships; no superuser, BYPASSRLS, CREATEDB or CREATEROLE; only CONNECT, schema USAGE and migration-ledger SELECT after migration 053 | **PROPOSED — NOT APPROVED** | Existence, exact attributes, both-direction membership absence, database CONNECT, ownership absence, object ownership absence, effective privilege and PUBLIC ACL checks |
| `eazinvoice_global_state_service` | Global state documents | LOGIN, restricted role; source grants state-document data access | Unsuitable | Verify attributes and grants; it must not be reused for catalog inventory because it has a separate write boundary |
| `eazinvoice_tenant_runtime` | Company-scoped tenant operations | LOGIN and restricted attributes in migration 032; FORCE RLS and capability context required | Unsuitable | Existence and tenant controls remain separately unverified; not a catalog-inspection identity |
| `eazinvoice_tenant_broker` | Capability issuance and broker reads | LOGIN and restricted attributes in migration 032; owns/executes broker functions | Unsuitable | Broker privileges and ownership require separate verification |
| `eazinvoice_provisioner` | Company bootstrap entry point | LOGIN, NOINHERIT, connection-limited; provisioning grants and function execution | Unsuitable | Must remain isolated from inspection and must not be used for catalog review |
| `eazinvoice_bootstrap_owner` | SECURITY DEFINER bootstrap owner | NOLOGIN ownership role | Unsuitable | No login and ownership-sensitive authority |
| `eazinvoice_session_lifecycle` | Session lifecycle operations | LOGIN role created by migration 034; specialized session boundary | Unsuitable | Session grants and memberships require separate verification |
| `eazinvoice_session_registry_owner` | Session object owner | NOLOGIN ownership role | Unsuitable | Ownership state only; not a login identity |
| `eazinvoice_global_security_audit_writer` | Append-only security audit writes | LOGIN, restricted writer created by migration 035 | Unsuitable | Audit-table grants and memberships require separate verification |
| `eazinvoice_global_security_audit_owner` | Audit object owner | NOLOGIN ownership role | Unsuitable | Ownership-sensitive and not a login identity |
| `eazinvoice_kyc_authority` | Candidate KYC decision authority | Candidate migration 052 defines NOLOGIN restricted authority | Insufficient evidence | Candidate migration is not approved baseline; existence and authority are unverified |
| `eazinvoice_kyc_writer` | Candidate KYC writer | Candidate migration 052 defines LOGIN, restricted writer | Insufficient evidence | Candidate migration is excluded; existence, grants and memberships are unverified |
| `eazinvoice_accounting_writer` | Candidate accounting-period authority | Candidate migration 048 defines NOLOGIN restricted role | Insufficient evidence | Candidate migration is excluded; role and privileges are unverified |
| `eazinvoice_entitlement_reader` | Candidate entitlement authority | Candidate migration 051 defines NOLOGIN restricted role | Insufficient evidence | Candidate migration is excluded; role and privileges are unverified |
| `eazinvoice_dev_acceptance_owner` | Acceptance database owner | Local provisioning identity; ownership is intentionally privileged relative to application roles | Unsuitable | Must not be used as inspection identity; verify ownership separately |

## Findings and evidence boundaries

Migration 053 is the only reviewed source that explicitly defines a dedicated
startup-read role and validates the properties required for this inspection
boundary. It requires the role to be provisioned before the migration, rejects
prohibited attributes and memberships, and limits its object privileges to the
migration ledger.

This is source evidence only. It does not prove that the role exists in the
shared cluster, has the expected attributes, has no reverse memberships, owns
no application objects, or can connect to `postgres`. The previous role
inventory was not executed in this milestone.

The bootstrap, tenant, global-state, session, audit and KYC roles have
specialized operational boundaries. Reusing any of them for catalog inspection
would create an unapproved privilege or ownership coupling. Candidate roles
from migrations 046–052 remain excluded and cannot be selected by inference.

## Proposed inspection identity

`eazinvoice_startup_read` is the only source-supported candidate for a
read-only inspection identity. This is **PROPOSED — NOT APPROVED**. It may be
used in a future authorization only after a separately authorized connection
to `127.0.0.1:5432/postgres` verifies the exact R3 scripts' identity contract.

## Required authorization prerequisites

1. Approve the exact role name independently; no automatic role selection.
2. Approve the three R3 file hashes listed above.
3. Authorize only `127.0.0.1:5432/postgres` and PostgreSQL 17.x.
4. Verify `session_user = current_user = eazinvoice_startup_read`.
5. Verify LOGIN, non-superuser, non-BYPASSRLS, non-CREATEDB, non-CREATEROLE,
   non-REPLICATION and no memberships in either direction.
6. Verify no application database or object ownership and only the permitted
   read-only inspection privileges.
7. Preserve the R3 wrapper's ambient-libpq rejection, checksums, read-only
   transaction safeguards and evidence-directory protections.
8. Stop on any mismatch; do not repair, alter, grant, revoke or retry.

## Completion statement

Only repository source and documentation were read. No credentials, passwords,
private keys or application data were read. No database, role, privilege,
migration, Docker or application operation was performed. No inspection role
was automatically selected or approved.
