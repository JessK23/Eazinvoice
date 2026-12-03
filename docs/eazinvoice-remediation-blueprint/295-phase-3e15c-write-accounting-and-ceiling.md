# Phase 3E.15C — Accurate PostgreSQL Write Accounting and Transaction Ceiling

## Final verdict

**WRITE ACCOUNTING CORRECTED — CEILING ENFORCED — VALIDATION READY**

The guarded test harness now counts affected rows without falsely labeling PostgreSQL upserts as inserts, records unclassified mutations explicitly, and enforces an approved total-row budget before further controlled mutations can proceed. A budget violation rejects the transaction path and the rollback harness rolls it back. No live fixture measurement or database write was performed.

## Repository baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- Existing worktree changes preserved.
- No staging, commit, push or deployment performed.
- Reports 293 and 294 reviewed.

## Files changed

- `apps/api/src/postgres-write-footprint.js`
- `apps/api/src/postgres-persistence-adapter.js`
- `apps/api/src/postgres-test-transaction.js`
- `tests/postgres-write-footprint.test.js`
- This untracked report.

## Corrected accounting design

The inspector now reports `inserts`, `updates`, `deletes`, `unclassified`, `total`, and statement count. Plain INSERT, UPDATE and DELETE statements are classified directly. `INSERT ... ON CONFLICT ...` and DML hidden behind a CTE are reported as `unclassified`, because the PostgreSQL result metadata available to this harness does not prove which branch occurred. Their affected rows still contribute exactly once to the total budget.

Zero-row mutations remain visible as statements with zero affected rows. Multi-row results use PostgreSQL's returned `rowCount`, so each affected row is included once.

## Baseline-aware ceiling and enforcement

`createWriteFootprint({ maxTotalRows })` accepts an explicit non-negative integer budget. The budget is not hardcoded to 7,649. Every instrumented mutation is checked immediately after execution; if the cumulative affected-row total exceeds the budget, the collector records the observed effect, marks the budget exceeded, and throws.

Subsequent controlled mutations are rejected before execution. The shared persistence queue now remains rejected after the first failure rather than swallowing the error, so `flush()` cannot silently succeed after a budget violation. The rollback harness always rolls back the externally owned transaction in its `finally` path.

The budget is passed through the shared setup transaction into the transaction-scoped persistence adapter, covering queued writes and projection/normalized synchronization performed by the existing persistence path.

## Transaction and service-context safeguards

Preserved and tested:

- one externally owned PostgreSQL transaction and connection;
- advisory transaction lock;
- explicit `flush()` before normal completion;
- rollback-only measurement behavior;
- transaction-control rejection inside the callback;
- test-only, transaction-local service context;
- production and non-test target rejection;
- no HTTP exposure of the service context;
- no RLS weakening, grants, migrations or production configuration changes.

## Test results

Focused write-harness tests: **12 passed**.

Selected PostgreSQL, ownership, ledger, Expense accounting, reporting and Expense Web regressions: **51 passed, 0 failed, 1 skipped**.

Covered cases include plain INSERT/UPDATE/DELETE, upsert classification, zero-row behavior, ceiling violation, rollback after violation, shared transaction setup, service-context guards, Expense posting/reversal/cash controls, ledger identity, ownership and Expense Web regressions.

`git diff --check` passed. Syntax checks passed for all three changed source modules.

## Remaining limitations

- Upsert branch identity remains intentionally `unclassified`; total affected-row accounting remains enforced.
- This phase did not produce a new table-level measurement matrix.
- The 7,649 value from Report 293 remains a baseline observation, not a universal setup limit.
- No real fixture setup or live PostgreSQL measurement was executed here.
- PostgreSQL sequence movement and external effects remain outside the row budget and require separate validation.

## Final output

PHASE: `3E.15C`  
WRITE CLASSIFICATION: corrected; upsert branches explicitly unclassified  
UPSERT CLASSIFICATION: verified safe as unclassified  
TOTAL ROW ACCOUNTING: complete for returned affected-row counts  
WRITE CEILING: enforced  
ROLLBACK ON EXCESS: pass  
SHARED TRANSACTION: pass  
SERVICE CONTEXT: unchanged  
REAL DATABASE MEASUREMENT: not executed  
PERSISTENT DATABASE WRITES: `0`  
STAGING: unchanged  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
FINAL VERDICT: **WRITE ACCOUNTING CORRECTED — CEILING ENFORCED — VALIDATION READY**
