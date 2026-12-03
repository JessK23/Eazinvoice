# Phase 3E.16A — Real PostgreSQL API Write-Ceiling Integration

**Package:** ACCT-EXPENSE-01  
**Mode:** Targeted source implementation and automated testing only  
**Date:** 2026-10-14

## Root cause

Report 306 correctly identified that the physical write-footprint ceiling existed only in the rollback-only test harness. The normal PostgreSQL persistence adapter used by `createServerAsync()` opened ordinary authoritative transactions without a footprint collector or pre-commit ceiling.

## Implementation

The following files were changed for this phase:

- `apps/api/src/postgres.js`
- `apps/api/src/postgres-state.js`
- `apps/api/src/postgres-persistence-adapter.js`
- `apps/api/src/server.js`
- `tests/postgres-write-footprint.test.js`

The real transaction manager now accepts an explicitly supplied internal guard. When present, it:

1. requires `testOnly: true` and trusted internal caller `phase-3e16-api`;
2. requires a `_test` database and role `eazinvoice_test_runtime`;
3. verifies `current_database()` and `current_user` before mutation;
4. optionally runs the supplied baseline-consistency assertion;
5. instruments the actual transaction client with the existing footprint collector;
6. rejects nested `BEGIN`, `COMMIT`, and `ROLLBACK` attempts;
7. checks the ceiling before commit; and
8. rolls back on any guard, accounting, or mutation error.

The persistence adapter accepts a `writeCeilingGuardFactory`, creating a fresh collector per API mutation. `createServerAsync` forwards that factory only through its internal options path. No HTTP parameter, environment-only switch, or user-controlled input activates the guard. Production callers and normal transactions remain unchanged.

## Coverage

All state-document persistence, indexed-record replacement, normalized financial projection writes, audit writes, journal writes, journal-line writes, queued writes and UPSERTs flow through the instrumented transaction client when the guarded adapter is used. The existing collector preserves UPSERTs as `unclassified` rather than misclassifying them as INSERTs.

The guard is pre-commit: an exceeded ceiling throws before `COMMIT`, and the transaction manager issues `ROLLBACK`. The guarded client owns transaction control, preventing an accounting operation from committing independently.

## Verification

Passed:

- focused footprint, fixture and Expense tests: **36 passed, 0 failed**;
- accounting ownership, scope delegation, bank/cash identity, RLS and tenant tests: **16 passed, 0 failed**;
- combined relevant validation: **52 passed, 0 failed**;
- JavaScript syntax checks: passed;
- `git diff --check`: passed.

Coverage includes trusted/untrusted activation, wrong database/role guards, ceiling exceedance, rollback, nested transaction-control rejection, UPSERT accounting, queued writes, Expense atomicity, reversal protection, cash sufficiency and tenant isolation.

## Browser/API boundary

The source path is now capable of receiving a guarded factory from an internally constructed PostgreSQL API server. The live browser acceptance itself was not executed in this phase, and no database connection or financial mutation was performed. Phase 3E.16 must launch both API and browser with the explicit `.env.test.local` test configuration and supply the trusted guard factory; an unguarded server must not be used for acceptance.

## Safety status

- database writes: **0**;
- Expense posting/reversal: not executed;
- fixture creation: not executed;
- production/Render access: none;
- migrations/RLS/grants: none;
- staging/commit/push/deployment: none.

## Verdict

**API WRITE CEILING ENFORCED — EXPENSE ACCEPTANCE READY**

The previously authorized Expense acceptance may now be resumed only after constructing the guarded API instance with a fresh, baseline-derived ceiling and verifying both runtime connections target `eazinvoice_test`.
