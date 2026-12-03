# Phase 3C.71 — PostgreSQL Verification Recovery Report

## Final verdict

**ISOLATED TEST DATABASE REQUIRED**

The prior `EACCES` result was caused by the Codex sandbox's local-network restriction, not by a PostgreSQL authentication or application connection defect. An elevated read-only connection succeeds. However, the repository is currently configured for the local database `eazinvoice`, not an explicitly isolated verification database, so no state round-trip, schema migration, or concurrency test was run.

## Baseline

```text
branch       main
HEAD         c03dab38f030e61a112ff16c105855ba840a0f3a
origin/main  c03dab38f030e61a112ff16c105855ba840a0f3a
staging      empty
```

No source code, schema, database, staging index, commit, push, deployment, Render configuration, Android file, or unrelated artifact was changed.

## Environment findings

The repository loads PostgreSQL configuration from `.env` through `scripts/postgres-env.mjs`. The relevant configuration is:

```text
DATABASE_URL target: postgres://localhost:5432/eazinvoice
EAZINVOICE_STORAGE: json
EAZINVOICE_POSTGRES_DUAL_WRITE: false
EAZINVOICE_CORE_TABLE_SYNC: true
EAZINVOICE_REPORTS_SOURCE: postgres
```

No separate test database URL is configured. Existing validator defaults mention disposable database names such as `eazinvoice_p21b_test` and `eazinvoice_p21b_restore`, but those validators provision, migrate, restore, or alter database state and were not executed during this read-only diagnosis.

No PostgreSQL Windows service could be inspected from the restricted shell because Service Control Manager access was denied. That is an inspection-permission limitation, not evidence that the service is absent.

## EACCES diagnosis

The original verifier attempt from the restricted shell failed on both local addresses:

```text
connect EACCES ::1:5432
connect EACCES 127.0.0.1:5432
```

`Test-NetConnection localhost -Port 5432` also failed in the restricted shell.

An elevated, read-only application connection using the repository's configured endpoint succeeded:

```json
{"reachable":true,"database":"eazinvoice"}
```

Therefore the strongest supported conclusion is:

```text
EACCES root cause: Codex/sandbox network permission restriction.
PostgreSQL local endpoint: reachable when executed with elevated network permission.
Application credentials: accepted by the local endpoint for the read-only connection.
```

No credential value was printed or changed.

## Database safety assessment

The reachable database is named `eazinvoice` and is not proven to be disposable or isolated. It must not be used for state round-trip, migration, import, rollback, or concurrency verification under this diagnostic gate.

The existing `postgres-verify-state.mjs` script is not read-only: it calls `saveStateToPostgres` before loading and comparing state. The existing P21 validators also create/restore databases, roles, schemas, or test state. They require a separately authorized isolated database before execution.

## Safe path for the next verification phase

An operator should first provision or designate an explicitly isolated non-production database, for example the repository's existing validator target `eazinvoice_p21b_test`, with a separate test role and no production data. That provisioning step must be separately authorized and must not reuse the current `eazinvoice` database.

The subsequent verification phase should:

1. Supply the isolated database URL through the process environment only; do not commit it to `.env` or source control.
2. Run the existing schema/connection verification against that database.
3. Initialize the required schema using the approved migration procedure.
4. Exercise provider-settlement projection, match, unmatch, reload, duplicate prevention, tenant isolation, and competing-operation tests against that isolated database.
5. Run the PostgreSQL state/report verifiers only after confirming their writes target the isolated database.
6. Run multi-process tests with separate processes using the same isolated database and record transaction/lock outcomes.
7. Preserve the production/local `eazinvoice` database and do not run destructive cleanup against it.

The following are safe diagnostic examples once an isolated endpoint has been explicitly provisioned and supplied through the environment:

```text
node scripts/postgres-check.mjs --verify-schema
node scripts/postgres-verify-core.mjs
node scripts/postgres-verify-reports.mjs
```

`postgres-verify-state.mjs` and the P21 validators require an explicit write-safety review because they perform state persistence or disposable-database setup.

## Readiness classification

| Evidence class | Result |
| --- | --- |
| Static repository configuration | PASS — `DATABASE_URL` is loaded through the existing helper and masked in diagnostics. |
| Restricted-shell connectivity | BLOCKED — sandbox/local TCP access returned `EACCES`. |
| Elevated read-only connectivity | PASS — local `eazinvoice` database responded. |
| Isolated test database identity | NOT AVAILABLE — current target is `eazinvoice`. |
| PostgreSQL persistence/reload evidence | NOT RUN — would target a non-isolated database. |
| Multi-process concurrency evidence | NOT RUN — requires isolated database and coordinated processes. |
| Production database safety | PRESERVED — no database mutation was attempted. |

## Remaining prerequisites

- Explicitly designate or provision an isolated non-production PostgreSQL database.
- Confirm its schema/migration procedure and test role without exposing credentials.
- Authorize the existing state/report verification scripts against that database.
- Add or run a dedicated provider-settlement Banking persistence/reload and multi-process verification harness.
- Keep Render and production configuration unchanged.

## Report and implementation status

Phase 3C.68 remains committed at `c03dab38f030e61a112ff16c105855ba840a0f3a`. No implementation correction is indicated by this diagnosis. The accepted Banking code remains unchanged.

Report 150 is an uncommitted diagnostic artifact. No staging, commit, push, deployment, schema change, migration, database write, or cleanup was performed.
