# DEV-STARTUP-25B-R2-A2 — Final Authorization Request

## Decision status

**USER AUTHORIZATION: PENDING**  
**LIVE EXECUTION: BLOCKED**

This request is limited to one read-only role inventory operation. It does not
authorize provisioning, migrations, application startup or Recovery access.

## Inspection identity

Proposed role: `eazinvoice_startup_read` (**PROPOSED — NOT APPROVED**).

The live role must be LOGIN, NOSUPERUSER, NOCREATEDB, NOCREATEROLE,
NOREPLICATION and NOBYPASSRLS, have no memberships in either direction, own
no application database or object, and have no unnecessary write privileges.

## Endpoint and scope

- PostgreSQL 17.x only
- Host `127.0.0.1`
- Port `5432`
- Database `postgres`
- Read-only system-catalog inspection only
- Application databases, application tables and tenant data prohibited

## Exact approved files

| File | SHA-256 |
|---|---|
| `docs/dev-startup-25b-r2a-identity.sql` | `167E99912AE4D7A28FA9B987AD7F6D9325B2BFB78558FA1CC366F440CD40E901` |
| `docs/dev-startup-25b-r2a-inventory.sql` | `2D1D410634F39411D1AFD68922F787CF80B7927D39347C9AE794590FF7211EEF` |
| `docs/dev-startup-25b-r2a-inventory.ps1` | `9F444BCFE03DABB91FF828605BD6A4AEDA774D7312FB1D8ADA4920EDBF392BF4` |

The authorization package checksum is:

`9A40C45371CDDDB951C1EEABB8993518334A3715AD3D5EA6B4231882E346FF1A`

## Permitted operations

After explicit approval, the wrapper may verify file hashes and the PostgreSQL
17 `psql.exe`, reject ambient libpq configuration, create a new evidence
directory, run identity preflight, and then run the inventory in a separate
read-only session. Catalog scope is limited to role attributes, bidirectional
memberships, database ownership, direct named-role ACLs, direct PUBLIC ACLs
and individual effective database privileges for the approved role list.

## Prohibited operations

No writes, grants, revocations, role changes, migrations, repairs, retries,
fallback credentials, application-data queries, Docker, application startup,
or access to `eazinvoice`, `eazinvoice_test`, Recovery R1 or Recovery R2.

## Mandatory stop conditions

Stop immediately on any checksum, executable, role, endpoint, version,
membership, ownership, privilege, configuration, evidence-directory,
permission, SQL or PowerShell mismatch. Do not repair, retry or substitute a
different role, database, credential or executable.

## Outstanding uncertainties

The proposed role's live existence and attributes have not been verified. Its
ability to inspect every required catalog item is also unverified. A separate
privileged attestation may be required if ordinary catalog visibility cannot
establish ownership or ACL facts; such attestation is outside this request.

## Required user approval

Approval must explicitly name `eazinvoice_startup_read`, approve the three file
hashes and package hash, authorize only `127.0.0.1:5432/postgres`, and approve
the read-only catalog scope and stop conditions above.

No live operation was performed while preparing this request.
