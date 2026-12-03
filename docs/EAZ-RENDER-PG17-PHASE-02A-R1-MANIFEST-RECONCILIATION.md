# EazInvoice Phase 02A-R1 Migration Manifest Reconciliation

Status: `EAZ_RENDER_PG17_PHASE_02A_R1_ACCEPTED`

## Root cause

The approved Phase 1 scope named migrations `001–044` and `053`, but `database/migration-manifest-026-034.json` stopped at `044`. The migration loader and plan builder consume the manifest rather than scanning the directory, so migration 053 was silently omitted from the authoritative plan. Migration 053 is a normal database migration with an explicit precondition: `eazinvoice_startup_read` must already be provisioned with restricted attributes. It does not create roles or databases, but it performs database-local grants/revokes and records its ledger entry.

## Corrected scope

The manifest now contains the exact ordered scope:

- `001–044`, including both distinct `006` files;
- `053_startup_read_role.sql` appended after `044`;
- ledger aliases for migrations 032 and 033 preserved;
- migrations 045–052 remain excluded; no numeric inference authorizes them;
- missing migration 045 remains explicitly absent and `migration045: false` remains enforced by the plan builder.

The manifest remains candidate-not-production-approved. Adding 053 reconciles the approved offline scope; it does not authorize execution or production use.

## Authority and safety

Migration 053 must run through the controlled migration executor only after the startup-read role has been separately provisioned and verified. The startup-read role cannot execute migrations: secure startup uses it only for read-only identity/schema-readiness queries, and the migration itself requires DDL/grant authority unavailable to that role. No role, grant, RLS policy or database permission was changed here.

The migration runner validates manifest membership, duplicate entries, excluded candidates, file existence, deterministic order and SHA-256 fingerprints. The plan remains plan-only and reports no database access or SQL execution.

## Files modified

- `database/migration-manifest-026-034.json`
- `tests/accounting-migration-runner.test.js`
- `tests/global-security-audit-migration-contract.test.js`
- This reconciliation report.

## Offline regression

```text
node --test tests/accounting-migration-runner.test.js tests/global-security-audit-migration-contract.test.js tests/acceptance-baseline-verifier.test.mjs
49 passed, 0 failed
node --check scripts/accounting-migration-runner.mjs                 PASS
node --check scripts/postgres-check.mjs                              PASS
git diff --check                                                      PASS
```

Coverage includes required 053 membership, both 006 files, candidate exclusion, missing-file failure, duplicate/reordered/changed manifest failure, checksum enforcement, and plan-only/no-SQL execution behavior.

## Outstanding blockers

- No PostgreSQL role or privilege inventory has been executed in this milestone.
- Startup-read role existence and attributes remain live-verification requirements.
- Migration checksums and ledger state require a separately authorized disposable PostgreSQL 17 acceptance run.
- Existing shared-cluster role collisions and migration authority remain separate approval gates.
- Production migration approval remains absent.

No PostgreSQL, Render, Docker, migration, deployment, GitHub, or Recovery operation occurred.
