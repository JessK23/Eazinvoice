# Phase 3E.15H — Baseline-Aware Physical Write Budget Derivation

**Package:** ACCT-EXPENSE-01  
**Mode:** Source implementation and automated tests only  
**Date:** 2026-10-14

## Scope

This phase establishes a reusable, fail-closed derivation of the PostgreSQL write ceiling for the corrected partial-fixture sequence. It does not connect to PostgreSQL, create fixtures, measure a live footprint, change production behavior, or authorize a commit or deployment.

The corrected manifest remains 39 logical records, of which two compatible users already exist and 37 are expected to be created. The earlier 7,649-row measurement is not used as a universal ceiling.

## Implemented contract

`apps/api/src/postgres-write-budget.js` now requires:

- a verified baseline with table counts;
- every projection refresh to declare `known: true`, a named mutation path, its exact pre-refresh table counts, and projected post-refresh counts;
- every direct mutation to declare `known: true`, a named mutation path, and a non-negative maximum affected-row count;
- every required mutation path to be represented by one of those bounded refreshes or direct effects.

The first refresh must match the verified baseline. Later refreshes must provide their own pre-refresh counts, so repeated projection replacement cannot be under-counted by reusing the initial baseline.

The derived ceiling is:

```text
sum over each bounded refresh:
  (all rows in its pre-refresh table counts + all rows in its projected table counts)
+ sum of explicitly bounded direct mutation maxima
```

This accounts conservatively for replacement-style persistence, including rows deleted from and inserted into a serialized projection. It does not assume that an UPSERT is an INSERT; the existing footprint collector continues to classify ambiguous DML as `unclassified` and count its affected rows.

The baseline is canonicalized recursively into a token. `assertPostgresWriteBudgetBaseline` rejects execution when the database baseline differs from the token captured during derivation. The resulting `maxTotalRows` is passed to the existing Phase 3E.15C footprint collector, whose transaction-local enforcement rejects the mutation that would exceed the ceiling and causes rollback.

Unknown projection sizes, missing pre-refresh counts, unnamed/uncovered paths, unbounded direct effects, invalid counts, and baseline mismatches fail closed. No arbitrary percentage buffer or hard-coded 7,649 value is used.

## Production behavior and optimization boundary

No full-projection replacement was removed or changed in this phase. The existing production persistence sequence remains intact. Any future reduction in projection write amplification requires a separate accounting review and acceptance; it is not silently introduced as a test optimization.

## Verification

Passed:

- `node --test tests/postgres-write-footprint.test.js tests/e2e-session-fixture.test.js` — **23 passed, 0 failed**;
- `node --test tests/expense-accounting.test.js` — **12 passed, 0 failed**;
- `node --check apps/api/src/postgres-write-budget.js`;
- `git diff --check`.

The tests cover bounded derivation, repeated/baseline-sensitive refresh inputs, unknown and uncovered paths, unbounded direct effects, invalid counts, baseline invalidation, the existing runtime ceiling, rollback behavior, guarded transaction context and Expense accounting regressions.

## Safety status

- PostgreSQL connections: none;
- fixture creation or measurement: none;
- financial writes: none;
- production database access: none;
- source/configuration deployment: none;
- staging, commit, push: not performed.

## Verdict

**BASELINE-AWARE CEILING IMPLEMENTED — VALIDATION READY**

The next phase may perform one separately authorized rollback-only validation after obtaining a fresh verified baseline and supplying the complete bounded refresh/direct-effect manifest. Permanent fixture creation remains a separate authorization.
