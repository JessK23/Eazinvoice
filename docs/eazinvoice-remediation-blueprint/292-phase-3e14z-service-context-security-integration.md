# Phase 3E.14Z — Service-Context Security and Test-Harness Integration

## Final verdict

**EXISTING SERVICE CONTEXT SAFELY INTEGRATED — SECURITY VERIFIED — MEASUREMENT READY**

The existing application service-context mechanism is now available to the guarded rollback-only harness without changing production RLS, database roles, grants, schema, or HTTP behavior. Real fixture measurement was not executed.

## Repository baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`.
- Branch: `main`.
- HEAD: `fc5b196942249c61cb953f96f94195718a44b4f3`.
- Staging index: empty.
- Existing worktree changes preserved.

Reports 287, 288, 290, and 291 were reviewed before implementation.

## Exact RLS policy and semantics

Migration `022_production_data_integrity_rls.sql` defines:

- function `eazinvoice_rls_bypass()` as a transaction/session-setting check for `app.rls_bypass`;
- forced RLS on `eazinvoice_state_documents`;
- service-only policy `eazinvoice_state_documents_service_only` with `USING` and `WITH CHECK` requiring `eazinvoice_rls_bypass()`;
- tenant policies on business-scoped tables using `business_id = eazinvoice_current_business_id()` unless the existing service context is active.

The state-document policy is intentionally not business-scoped. The existing normal PostgreSQL state persistence path calls `withPostgresTransaction(..., { rlsBypass: true })`, which sets `app.rls_bypass=true` with `set_config(..., true)` on the same transaction connection.

The test database role remains non-superuser, non-createdb, non-createrole, and `BYPASSRLS=false`. No role or grant was changed. The service context is an application-controlled session setting used by trusted internal persistence operations; it is not a new database privilege.

## Implemented test-only integration

`withRollbackOnlyPostgresTransaction()` now accepts an explicit `serviceContext: true` option only when all of these conditions hold:

- rollback harness enablement is active;
- environment is not production;
- database name ends in `_test`;
- the same externally owned connection is inside the harness transaction.

When enabled, the harness sets the existing application context with:

`select set_config('app.rls_bypass', 'true', true)`

The setting is transaction-local. The harness still owns `BEGIN`, advisory locking, `ROLLBACK`, and connection release. It does not expose the option through HTTP, accept arbitrary SQL, alter RLS policies, or grant a privileged role.

No production caller was changed to activate this option. The existing production persistence behavior remains the source of the service context for normal PostgreSQL state writes.

## Security test coverage

Focused harness tests verify:

1. Explicit guarded service-context activation.
2. Transaction-local context ordering before rollback.
3. Rejection in production.
4. Rejection for a non-test database.
5. Rejection when the rollback/inspection guard is not enabled.
6. Continued rejection of callback transaction-control statements.
7. Shared-client persistence and serialized setup-operation behavior.

Source tests also preserve the existing tenant/business authorization checks. No user-controlled HTTP path can set `serviceContext`.

## Verification results

- Transaction/write-footprint harness tests: **9 passed, 0 failed**.
- RLS, tenant, ownership, accounting-scope, ledger-identity, and Expense regressions: **31 passed, 0 failed**.
- Syntax checks: passed for modified harness modules.
- `git diff --check`: no whitespace errors; only existing CRLF normalization warnings were reported.
- Real fixture measurement: **not executed**.
- Persistent database writes: **0**.

## Transaction and tenant-safety assessment

- One externally owned PostgreSQL transaction: preserved.
- One connection: preserved.
- Advisory lock: preserved.
- Serialized persistence queue and `flush()`: preserved.
- Nested commits: rejected by the rollback-only client.
- Service context: transaction-local and not persisted after rollback.
- Production RLS policies and database roles: unchanged.
- Tenant isolation: no regression in source-level tests.

The actual live RLS write/read behavior with the service context remains a prerequisite for the next measurement. This phase did not claim production or live-database acceptance.

## Remaining limitations

The next phase needs a fresh explicit authorization for one rollback-only measurement using `serviceContext: true`. It must re-verify the local test database identity, capture a pre-snapshot, execute only the 38-effect setup contract, flush, roll back, and compare a fresh post-snapshot. No permanent fixture setup or Expense browser acceptance is authorized by this report.

## Final output

PHASE: `3E.14Z`  
SERVICE-ONLY TABLE: `eazinvoice_state_documents`  
SERVICE CONTEXT: `app.rls_bypass=true`, transaction-local existing application mechanism  
SECURITY SEMANTICS: service-only state-document policy; tenant tables also honor existing context bypass; no new grants or role privilege  
TEST-ONLY INTEGRATION: implemented  
PRODUCTION RLS: unchanged  
TENANT ISOLATION: pass in source-level tests  
SHARED TRANSACTION: pass  
FOCUSED TESTS: 9 harness tests passed  
EXPENSE/RLS REGRESSIONS: 31 passed  
REAL MEASUREMENT: not executed  
PERSISTENT DATABASE WRITES: `0`  
SOURCE FILES CHANGED: `apps/api/src/postgres-write-footprint.js`, `tests/postgres-write-footprint.test.js`, and this report  
STAGING: empty  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
REPORT: `292-phase-3e14z-service-context-security-integration.md`
