# EazInvoice — DEV-STARTUP-25B-R2-A2 Authorization Package

## Authorization status

**AUTHORIZATION STATUS: PENDING USER APPROVAL**  
**LIVE EXECUTION: NOT AUTHORIZED**

This is a source-only authorization package. It does not approve or perform a
PostgreSQL connection, role inspection or inventory.

## Scope and security boundary

The future operation is limited to read-only PostgreSQL system-catalog
inspection against PostgreSQL 17.x at `127.0.0.1:5432/postgres`. Connections
to `eazinvoice`, `eazinvoice_test`, recovery databases and application data are
prohibited. Role creation, alteration, grants, revocations, migrations and
application startup are prohibited.

## Proposed inspection identity

`eazinvoice_startup_read` is proposed but not approved. Before execution it
must be independently verified as LOGIN, NOSUPERUSER, NOCREATEDB,
NOCREATEROLE, NOREPLICATION and NOBYPASSRLS, with no direct memberships in
either direction, no unauthorized ownership and no unnecessary write
privileges.

## Exact reviewed files

| File | SHA-256 |
|---|---|
| `docs/dev-startup-25b-r2a-identity.sql` | `167E99912AE4D7A28FA9B987AD7F6D9325B2BFB78558FA1CC366F440CD40E901` |
| `docs/dev-startup-25b-r2a-inventory.sql` | `2D1D410634F39411D1AFD68922F787CF80B7927D39347C9AE794590FF7211EEF` |
| `docs/dev-startup-25b-r2a-inventory.ps1` | `9F444BCFE03DABB91FF828605BD6A4AEDA774D7312FB1D8ADA4920EDBF392BF4` |

Any mismatch is an immediate STOP condition. The files must not be modified
as part of execution.

## Proposed execution sequence

### Phase A — Pre-execution validation

Verify the three hashes, the explicitly supplied PostgreSQL 17 `psql.exe`
path and version, the separately approved role, the exact endpoint and an
unused evidence directory. Reject ambient PostgreSQL/libpq configuration and
do not request elevated credentials.

### Phase B — Identity preflight

Using the approved inspection identity, enforce read-only session
characteristics and run the identity SQL. Verify endpoint, PostgreSQL 17.x,
`session_user`, `current_user`, role attributes and bidirectional memberships.
Stop immediately on any mismatch.

### Phase C — Read-only inventory

Only after Phase B succeeds, establish the separately guarded inventory
session. Revalidate identity, enforce read-only boundaries and query only
approved PostgreSQL catalogs for the 15 approved EazInvoice roles,
bidirectional memberships, database ownership, direct named-role ACLs, direct
PUBLIC ACLs and effective database privileges. No application tables may be
queried.

## Mandatory stop conditions

Stop without retry or repair if the role, endpoint, PostgreSQL version,
`psql.exe` path, file hash, evidence directory, configuration, identity
preflight, permission state or any SQL/PowerShell operation differs from the
approved contract. Stop for any unexpected ownership, elevated attribute,
membership, application-data access or unapproved operation.

## Evidence and audit requirements

The evidence package may contain the authorization reference, approved role,
file hashes, client/server version, endpoint, identity result, role attributes,
memberships, ownership, ACLs, effective privileges, exit status and hashes of
generated evidence files. It must not contain passwords, connection secrets or
application data.

## Explicit authorization statement

Completion of this document is not authorization. A separate approval must
explicitly name `eazinvoice_startup_read`, the three exact file hashes, the
endpoint `127.0.0.1:5432/postgres`, the read-only catalog scope and all stop
conditions above before any live inventory is considered.

## Outstanding requirements and recommendation

The role's live existence, attributes, memberships, ownership and privileges
remain unverified. Therefore the recommendation is **NO-GO** for live R2-A2
inventory until explicit user approval and a separate authorized execution.

No PostgreSQL, SQL, PowerShell, `psql.exe`, Docker, migration, application or
Recovery operation was performed while preparing this package.
