# EazInvoice Render PostgreSQL 17 Phase 02B Controlled Live Verification Plan

Status: `EAZ_RENDER_PG17_PHASE_02B_PREP_ACCEPTED`

This document is an executable-but-unexecuted plan. No PostgreSQL, Render, Docker, migration, deployment, credential, GitHub, or Recovery operation was performed while preparing it.

## 1. Evidence baseline

The current manifest contains 46 entries: migrations 001–044, including both distinct 006 files, followed by `053_startup_read_role.sql`. Migrations 045–052 remain excluded. The 032/033 ledger aliases are retained.

Pinned source checksums:

```text
database/migration-manifest-026-034.json  57B349848567E4D7B3831578BF50E809BE740678CA89E4114F15CD84F0C54A75
database/migrations/053_startup_read_role.sql  6951D2C460619A1A8B6E7F6CB4A3F2B0AF1C81BAC91649B5771A76B35A14FE39
scripts/accounting-migration-runner.mjs  9FA808D660434237DA76959E64CEEAF77A1275502C90B98954C869AC117603D8
apps/api/src/postgres-connection-contract.js  2A27BAC5B4563647426885C07D2995FE1475C477990CAE90AF2552110127F661
apps/api/src/secure-startup.js  EC17D94B750CA3B9A260D9DA211E12048D7340CB51104579CB8DB4010F076869
```

Migration 053 is compatible with controlled migration execution only after `eazinvoice_startup_read` is separately provisioned and verified. It is not executable by the startup-read role.

## 2. Target and connection preflight

Every live command must be run only after explicit approval identifies the target and role. The first connection must be read-only and must use a separately supplied secret mechanism; no password may appear in command history or evidence.

Approved preflight shape, not executed here:

```powershell
$env:PGAPPNAME = 'eazinvoice-phase-02b-readonly-preflight'
$env:PGSSLMODE = 'verify-full'
psql.exe --host $ApprovedHost --port $ApprovedPort --dbname $ApprovedDatabase --username $ApprovedInspectionRole --set ON_ERROR_STOP=1 --command "BEGIN READ ONLY; SELECT current_database(), inet_server_addr(), inet_server_port(), version(), session_user, current_user; ROLLBACK;"
```

Acceptance requires PostgreSQL major version 17, the explicitly approved database and endpoint, `session_user = current_user =` the approved inspection role, and no prohibited role attributes or memberships. Any mismatch stops the run before subsequent queries.

## 3. Read-only role and privilege inspection

After identity preflight, run only catalog queries in a read-only transaction. The approved query set must inspect `pg_roles`, `pg_auth_members`, database/schema/table/function/sequence ACLs, `pg_class.relrowsecurity`, `pg_class.relforcerowsecurity`, `pg_policy`, and the migration ledger. Direct PUBLIC grants must be identified through catalog ACL expansion with grantee OID 0; effective checks for actual roles must be individual privilege checks.

Acceptance requires no superuser, BYPASSRLS, CREATEDB, CREATEROLE, replication, unauthorized membership, or migration privilege for runtime roles. Startup-read must have only the approved schema/ledger read authority and no write, sequence, or function execution authority.

## 4. TLS verification

The connection must use `verify-full`, an approved PEM CA, and certificate verification enabled. Evidence must capture only redacted connection metadata and never credentials.

Required checks:

- authenticated TLS handshake succeeds;
- certificate chain validates against the supplied approved CA;
- certificate hostname matches the approved endpoint;
- invalid CA and mismatched hostname fail;
- URL `sslmode` conflicts, insecure overrides, and duplicate parameters fail before connection;
- pool construction cleanup is observed on every failed preflight.

Configuration assertions are not handshake evidence. Invalid-CA and hostname-negative tests must use an authorized disposable/staging target, never production.

## 5. Migration verification

Read-only comparison must derive the expected ordered names from the pinned manifest, apply the 032/033 ledger aliases, and compare them with the target ledger. It must detect missing, duplicate, unexpected, reordered, and checksum-mismatched source entries. It must not repair or apply anything.

The startup-read role must be tested as unable to execute migration DDL in a disposable target. Any migration execution requires a separately approved migration authority, a fresh disposable database, and a pre-provisioned role plan.

## 6. RLS and tenant-isolation matrix

State-changing tests are separate from this read-only plan and require explicit disposable-database authorization.

| Test | Target | Operation | Acceptance |
|---|---|---|---|
| RLS inventory | approved catalog target | read-only | tenant tables have RLS and FORCE RLS as required |
| Company A positive | fresh disposable DB | authorized transaction | A reads/writes only A |
| Company B positive | same disposable DB, isolated transaction | authorized transaction | B reads/writes only B |
| Cross-company negative | fresh disposable DB | unauthorized query | rejected or empty by enforced policy |
| Capability mismatch | fresh disposable DB | transaction-local context | rejected before tenant SQL |
| Pool reuse | fresh disposable DB | A then B on same simulated/reused pool | no stale context leakage |
| Inter-company payment | fresh disposable DB | explicitly authorized workflow | payment allowed without unrelated ledger visibility |

No mocked result may be reported as live RLS evidence.

## 7. Stop conditions

Stop immediately on any checksum mismatch, wrong endpoint/database/version, authentication failure, unexpected role attribute or membership, insufficient catalog access, non-`verify-full` TLS, certificate/hostname failure, ledger mismatch, target classification uncertainty, unexpected migration, evidence-directory failure, or any request to access production/recovery targets.

No automatic retry, repair, migration, role change, privilege change, fallback credential, or target substitution is permitted.

## 8. Cleanup and rollback

Read-only verification requires no database rollback beyond transaction `ROLLBACK` and no filesystem cleanup outside its evidence directory. Disposable state-changing tests must use uniquely named databases/resources, bounded cleanup, pre-test ownership records, and an explicit rollback/retention decision. Failure cleanup must never touch existing databases, shared roles, production, Render-managed resources, or Recovery targets.

## 9. Proposed execution sequence

1. Independently approve exact script checksums, endpoint, database, role, CA source, and evidence directory.
2. Verify client executable/version and perform the read-only identity preflight.
3. Run read-only role, ACL, RLS metadata, migration-ledger, and manifest comparisons.
4. Stop and review evidence; do not proceed if any read-only acceptance gate fails.
5. Separately authorize a fresh disposable PostgreSQL 17 database for migration and tenant-isolation tests.
6. Separately authorize Render staging TLS capability verification.

## 10. Remaining blockers

- Live PostgreSQL 17 role and privilege state is unverified.
- Live Render TLS chain and hostname verification are unverified.
- Migration ledger state is unverified.
- FORCE RLS and tenant isolation require a disposable database run.
- No live execution authorization is included in this preparation milestone.

The plan is prepared and must not be executed without a new explicit authorization naming the exact target, role, checksums and permitted operations.
