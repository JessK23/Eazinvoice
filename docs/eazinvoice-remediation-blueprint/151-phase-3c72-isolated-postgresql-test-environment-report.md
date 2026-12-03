# Phase 3C.72 — Isolated PostgreSQL Test Environment Report

## Final verdict

**READY FOR LIVE POSTGRESQL VERIFICATION**

An isolated local PostgreSQL test database was provisioned safely for the next verification phase. The existing `eazinvoice` database was preserved and was not migrated, written, imported, truncated, or otherwise changed.

## Baseline and repository safety

```text
branch       main
HEAD         c03dab38f030e61a112ff16c105855ba840a0f3a
origin/main  c03dab38f030e61a112ff16c105855ba840a0f3a
```

The staging index remained empty. No application source, accounting implementation, Banking implementation, Render configuration, Android file, or production configuration was changed. Temporary provisioning wrappers were removed after use.

## PostgreSQL server and database identity

Read-only metadata established:

```text
PostgreSQL version: 17.11
Existing application database: eazinvoice
Existing application database owner: postgres
Connected administrative user: postgres
Target database before provisioning: absent
Target role before provisioning: absent
```

The new isolated target is:

```text
database: eazinvoice_test
host:     localhost
port:     5432
owner:    eazinvoice_test_runtime
```

No password or credential value is included in this report.

## Test role and permission boundary

The dedicated role `eazinvoice_test_runtime` was created as:

```text
LOGIN:          true
SUPERUSER:      false
CREATEDB:       false
CREATEROLE:     false
BYPASSRLS:      false
```

Privilege checks confirmed:

```text
CREATE on eazinvoice_test database: true
CREATE on eazinvoice database: false
CREATE on eazinvoice public schema: false
```

The role has no production credential reuse. The existing application database was not granted new privileges and was not modified.

## Test configuration

An ignored local-only `.env.test.local` file was created with the isolated target and test-mode settings. It is covered by the repository’s `.env.*` ignore rule and is not part of any commit.

It identifies:

```text
NODE_ENV=test
EAZINVOICE_ENV=test
EAZINVOICE_STORAGE=postgres
EAZINVOICE_POSTGRES_DUAL_WRITE=false
EAZINVOICE_CORE_TABLE_SYNC=true
EAZINVOICE_REPORTS_SOURCE=postgres
DATABASE_URL → localhost:5432/eazinvoice_test
```

The normal `.env` configuration continues to target `eazinvoice` and was not replaced.

## Schema initialization

The repository’s existing migration path was executed through a guard that refuses any host, port, or database other than local `eazinvoice_test`.

Migration initialization completed successfully through:

```text
025_accounting_authority_alignment
```

The explicit required-migration override was necessary because `scripts/postgres-check.mjs` defaults to the older `024_document_registry_foundation`, while the current application authority requires migration 025. A second guarded schema verification passed with the required migration explicitly set to 025.

No schema copy was improvised and no migration was run against `eazinvoice`.

## Connectivity

The dedicated role connected successfully to the isolated database:

```json
{"database_name":"eazinvoice_test","user_name":"eazinvoice_test_runtime"}
```

The earlier restricted-shell `EACCES` limitation remains a sandbox permission issue. Elevated local execution is the approved path for the upcoming live PostgreSQL verification.

## Verification readiness

The isolated environment is ready for:

- PostgreSQL state persistence and reload checks;
- provider-settlement Banking projection reconstruction;
- match and unmatch persistence;
- duplicate-match rejection;
- tenant and bank-account isolation checks;
- process restart/reload checks; and
- coordinated multi-process match and match/unmatch concurrency tests.

Those checks have not been run by Phase 3.72. Database creation and schema initialization establish readiness only; they do not constitute persistence or concurrency acceptance.

## Commands and safeguards executed

- Read-only server/database/role/extension metadata queries.
- Guarded role/database creation for the new target only.
- Dedicated-role connection identity verification.
- Permission checks against both the test and existing database.
- Guarded repository migration execution against `eazinvoice_test` only.
- Guarded schema verification requiring `025_accounting_authority_alignment`.

No production database operation, state verifier, report verifier, import, truncate, drop, or concurrency test was run.

## Remaining prerequisites for Phase 3.73

- Run the persistence and report verifiers with `DATABASE_URL` sourced only from `.env.test.local`.
- Confirm every verifier’s database identity before execution.
- Run settlement Banking reload and match/unmatch tests against this database.
- Run separate-process concurrency tests against this database.
- Keep Render deployment and production `eazinvoice` configuration unchanged.

Report 149, all prior reports, Android changes, and unrelated artifacts remain preserved. No staging, commit, push, or deployment was performed.
