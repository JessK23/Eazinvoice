# KYC-2F.26E — Migration 032 Role Provisioning Preflight

## Status

**KYC-2F.26E REQUIREMENTS IDENTIFIED — AUTHORIZATION REQUIRED**

This was a read-only preflight. No roles, grants, databases or privileges were changed.

## Existing cluster state

Read-only PostgreSQL catalog inspection confirmed:

- PostgreSQL 17.11 on the local Windows server.
- Current inspection connection: local `eazinvoice` as `postgres`.
- `eazinvoice_tenant_runtime`: does not exist.
- `eazinvoice_tenant_broker`: does not exist.
- No memberships involving either role exist.
- Rehearsal database `eazinvoice_kyc_rls_rehearsal` exists.
- Retained `eazinvoice_kyc_test` remains separate.
- Original `eazinvoice` remains separate.

No production resource was accessed.

## Exact role definitions in migration 032

Migration 032 conditionally creates both roles as:

```sql
LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION
```

The migration does not set a connection limit or password. That must be addressed in the approved execution procedure if the roles are used for login-based runtime tests; credentials must never be written to the repository or report.

## Role-specific operations

### `eazinvoice_tenant_broker`

- Owns `eazinvoice_tenant_capability_secrets`.
- Receives SELECT on that secret table through its RLS policy.
- Owns the capability issue and capability validation functions.
- Receives EXECUTE on both functions, although the issue function itself rejects callers whose `current_user` is not the broker.
- Receives SELECT on `eazinvoice_businesses` and `eazinvoice_team_members` through broker-only policies.

### `eazinvoice_tenant_runtime`

- Receives EXECUTE only on `eazinvoice_tenant_capability_valid_for_business`.
- Receives SELECT/INSERT/UPDATE/DELETE on listed business-scoped tables, subject to capability-based RLS.
- Receives USAGE on schema `public`.
- Is explicitly denied CREATE on schema `public`.
- Is denied access to the capability secret table and capability-issue function.

Migration 032 also changes table ownership for the secret table and both functions, creates/replaces policies, and grants runtime/broker access across the listed tables. These are database-local object changes, but role creation is cluster-wide.

## Scope and isolation

PostgreSQL roles are cluster-level. Creating these roles affects the local cluster even if they are intended only for `eazinvoice_kyc_rls_rehearsal`. Database `CONNECT` ACLs are database-specific, but migration 032 itself does not explicitly revoke CONNECT from the original databases. Therefore the proposed procedure must:

1. Create the two roles with the exact non-privileged attributes above.
2. Grant CONNECT only to `eazinvoice_kyc_rls_rehearsal`.
3. Verify they cannot connect to `eazinvoice` or `eazinvoice_kyc_test`.
4. Execute 032 only while connected to the rehearsal database.
5. Verify object grants and RLS with the runtime role, never as owner/superuser.

Because migration 032 grants table privileges and owns functions, the rehearsal database must be the only target. Existing databases and roles must not be modified.

## Separation recommendation

Migration 032 should be executed in two controlled stages:

- Cluster-admin stage: create the two roles and set database-specific CONNECT ACLs.
- Rehearsal-database stage: run the migration SQL and verify policies/grants.

If the current migration cannot guarantee database-specific CONNECT restrictions without modifying existing database ACLs, the safer route is to obtain approval for a narrowly scoped migration variant or a disposable PostgreSQL cluster. Do not silently rewrite migration 032 during acceptance.

## Cleanup proposal

After acceptance, before dropping roles:

1. Stop all runtime and broker sessions.
2. Revoke database CONNECT from the rehearsal database.
3. Confirm no objects or functions are owned by either role, or transfer ownership within the rehearsal database.
4. Revoke grants and drop only the two roles.
5. Drop the rehearsal database only under separate authorization.

Do not drop either role while it owns objects or has active sessions. Do not touch the original database, retained KYC database, or unrelated roles.

## Minimum approval request

Authorize, for the local cluster only:

- creation of `eazinvoice_tenant_runtime` and `eazinvoice_tenant_broker` with the exact non-superuser attributes above;
- database-specific CONNECT allowance only for `eazinvoice_kyc_rls_rehearsal`;
- execution of migration 032 against that database only;
- restricted-role D02 acceptance tests;
- retention of the roles/database until testing completes, followed by separately confirmed cleanup.

No SUPERUSER, CREATEDB, CREATEROLE, REPLICATION, INHERIT or BYPASSRLS privileges are requested.

## Files changed

- `scripts/kyc-2f26e-role-preflight.mjs` — read-only catalog preflight.
- `docs/KYC-2F.26E-MIGRATION-032-ROLE-PREFLIGHT.md` — this report.

No migration, application, database or role was modified.
