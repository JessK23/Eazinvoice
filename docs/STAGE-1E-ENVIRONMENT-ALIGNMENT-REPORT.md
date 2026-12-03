# EazInvoice — Stage 1E Environment Alignment Report

## Classification

**ENVIRONMENT INVESTIGATION COMPLETE — IMPLEMENTATION PARTIAL**

No PostgreSQL, Render or Docker connection was made. No runtime acceptance was executed.

## Actual repository architecture

- The application uses `DATABASE_URL` for the primary PostgreSQL pool in `apps/api/src/postgres.js`.
- Authoritative sessions use `EAZINVOICE_SESSION_DATABASE_URL` through `createConfiguredSessionAdapter()`.
- Company operations use an explicitly injected restricted pool through `apps/api/src/company-data-plane.js`.
- Stage 1E provisions a local disposable target through `scripts/lib/kyc-4b-postgres-provisioner.mjs` and runs migrations through `scripts/lib/kyc-4b-migration-runner.mjs`.
- Stage 1E bootstrap creates separate fixture, tenant-runtime and global-state pool paths, but the role-scoped accounting query factories are not yet connected to the Stage 1E bindings.
- Supabase variables in `.env.example` are for OTP/authentication; the accounting database is PostgreSQL.

## Local versus Render

| Area | Repository evidence | Status |
|---|---|---|
| PostgreSQL version | Disposable runner selects `postgres:17`; deployed version is not in source | Local test target confirmed; Render unverified |
| Schema/migrations | Canonical manifest existed through 043; 044 is now added | Source aligned after repair; live schema unverified |
| Database roles | Source expects setup, global-state, tenant runtime and broker roles | Names confirmed; live grants unverified |
| RLS policies | Migrations define RLS/FORCE RLS and policies | Source confirmed; live enforcement unverified |
| Application credentials | Local `.env` and `.env.test.local` exist; values were not read or exposed | Presence confirmed; validity unverified |
| Render credentials/database | No Render connection configuration is stored in the repository | Unverified and intentionally not accessed |
| Accounting repositories | PostgreSQL implementations and company-data-plane paths exist | Source confirmed; full runtime path incomplete |

There is no repository evidence proving that Local and Render differ. The current primary cause is incomplete acceptance connection wiring, with a separate manifest defect now corrected.

## Concrete repair

Updated `database/migration-manifest-026-034.json` to include:

`044_accounting_integrity_reversals_reconciliation.sql`

This matters because `scripts/postgres-check.mjs` uses that manifest for migration execution; without 044, the Stage 1 accounting reversal/reconciliation constraints would not be applied by the canonical migration path.

## Offline validation

- Relevant migration, pool, Stage 1E and accounting tests: **17/17 PASS**.
- Syntax checks: **PASS**.
- `git diff --check`: **PASS** with existing line-ending warnings only.

## Root causes of recurring blockers

1. The Stage 1E runner still lacks fully wired role-scoped query factories and complete runtime evidence checks.
2. The local and Render database states cannot be compared without a separately authorized read-only database inspection.
3. The canonical migration manifest omission of 044 was a real source-level alignment defect and is repaired offline.
4. The existing PowerShell launcher is the KYC-4B launcher, not a complete Stage 1E accounting launcher.

## Recommended acceptance environment

Use a **local disposable PostgreSQL 17** target first. The repository already contains a guarded provisioner, ownership labels, protected-target checks, migration runner and cleanup mechanism. A separate Render test database is a later alternative, but it would require separately managed credentials and an explicit nonproduction target. The live Render database must not be used for destructive acceptance.

## Remaining blockers

- Wire actual role-scoped PostgreSQL query factories into Stage 1E.
- Add runtime effective-grant and permission probes.
- Complete independent SQL-session, concurrency and rollback handlers.
- Finish full accounting reconciliation assertions and negative tests.
- Provide a dedicated Stage 1E launcher with dry-run and authorization-gated execution.
- Perform a separately authorized disposable PostgreSQL acceptance run.

## Next authorization boundary

Before runtime, the operator would need to authorize one run that creates only a newly owned PostgreSQL 17 disposable target, applies canonical migrations including 044, uses restricted credentials, runs synthetic fixtures and performs ownership-verified cleanup. That authorization has not been granted by this inventory.

Production and live Render resources remain untouched; production remains NO-GO.
