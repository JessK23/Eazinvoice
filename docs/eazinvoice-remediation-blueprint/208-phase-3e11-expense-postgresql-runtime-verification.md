# Phase 3E.11 — Isolated PostgreSQL Financial Runtime Verification

## Baseline

- Branch: `main`
- `HEAD`: `851946010ea3e5ba89bd934c31899124d88b8294`
- `origin/main`: `851946010ea3e5ba89bd934c31899124d88b8294`
- Staging index: empty
- Source changes: none
- Commit, push and deployment: not performed

## Database isolation evidence

The existing isolated environment from Report 151 was positively identified and used:

- Database: `eazinvoice_test`
- Host/port: local PostgreSQL `localhost:5432`
- Role: restricted `eazinvoice_test_runtime`
- PostgreSQL: 17.11
- Existing production/application database `eazinvoice` was not targeted.
- The test role is non-superuser, cannot create databases or roles, and has no production-database grant.
- Migration `025_accounting_authority_alignment` was verified with the existing guarded schema command.

No production database access, migration or configuration change occurred.

## Runtime test evidence

The disposable runtime harness used the PostgreSQL persistence adapter and a uniquely identified test user/business/cash account. It stopped at the first Expense creation attempt as required.

Observed failure:

```text
TypeError: transactionStore.createExpenseLocal is not a function
    at apps/api/src/store.js:7946
```

The PostgreSQL-backed `createExpense()` path invokes `transactionStore.createExpenseLocal(input)`, but `createExpenseLocal` is not exposed in the `createStore` API object. Source inspection also shows `reverseExpenseLocal` is not exposed. The failure is therefore a confirmed implementation defect in the PostgreSQL runtime path, not a database-access or test-harness failure.

A read-only database check after the failed transaction found zero `expenses` records in `eazinvoice_records`. The failed Expense did not produce a financial record or journal through this path.

## Results

| Area | Result |
|---|---|
| Database identity/isolation | PASS — live isolated target verified |
| Schema/migration readiness | PASS — migration 025 verified |
| Expense persistence | FAIL — confirmed missing store export causes PostgreSQL path TypeError |
| Cash sufficiency | BLOCKED — sequence stopped before the first Expense |
| Live concurrent spending | BLOCKED — not run after material defect |
| Advisory-lock behavior | BLOCKED — lock was not meaningfully tested through Expense mutation |
| Rollback/partial persistence | PARTIAL — failed attempt produced zero Expense record; complete financial rollback suite not run |
| Bank non-regression | BLOCKED — not run |
| Reversal integrity | BLOCKED — reversal path not reached |
| Idempotency | BLOCKED — Expense mutation not reached |
| Tenant/role safety | PARTIAL — no financial mutation test completed |
| Reporting integrity | BLOCKED — no accepted Expense was posted for reporting verification |

## Required correction scope

This phase made no correction. A narrow follow-up should first make the PostgreSQL transactional store expose the local Expense mutation functions required by `createExpense()` and `reverseExpense()`, then independently re-run the full runtime sequence. The correction must preserve the existing transaction/advisory-lock boundary and must not bypass PostgreSQL persistence by calling the local path outside the authoritative mutation.

## Remaining runtime gates

- Correct and independently re-accept the PostgreSQL Expense mutation path.
- Re-run persistence/reload and accounting-journal checks.
- Re-run live cash sufficiency and separate-process/concurrent 7,000 + 7,000 spending.
- Verify reversal, idempotency, tenant/role isolation and reporting after the correction.
- Browser workflow verification remains open.
- Render production deployment remains unauthorized.

## Verdict

**CORRECTION REQUIRED — FINANCIAL RUNTIME DEFECT**

The isolated PostgreSQL environment is available and safe, but ACCT-EXPENSE-01 is not runtime-verified because the PostgreSQL-backed Expense mutation fails before recording an Expense.
