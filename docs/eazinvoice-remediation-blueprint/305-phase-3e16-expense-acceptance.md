# Phase 3E.16 — PostgreSQL Expense Acceptance Readiness

**Package:** ACCT-EXPENSE-01  
**Mode:** Read-only readiness and write-authorization gate  
**Date:** 2026-10-14

## Environment

The explicit `.env.test.local` connection was verified read-only:

- database: `eazinvoice_test`;
- role: `eazinvoice_test_runtime`;
- PostgreSQL: 17.11 on local port 5432;
- normal `.env` database: `eazinvoice`;
- test override database: `eazinvoice_test`.

The normal application configuration was not changed. The API/browser acceptance run must be launched with the explicit test-only override so both exercise the same PostgreSQL database. No Render or production endpoint was used.

## Fixture preconditions

All required preconditions passed against the authoritative state document:

- Alpha: `usr_0020` / `biz_0020`;
- Beta: `usr_0021` / `biz_0021`;
- bank: `bacc_0013` → `acct_0153`;
- cash: `bacc_0014` → `acct_0154`;
- category: `expcat_0001`;
- Expense ledger: `usr_0020:biz_0020:5100`;
- October 2026 accounting period: present and open;
- bank balance: **₹17,850**;
- cash balance: **₹500**.

Existing `exp_0012` and historical reversal records were preserved. The relevant Alpha history currently contains four Expenses, one reversal, and six posted journals. `exp_0012` is already a recorded ₹9,500 cash Expense and must not be edited or reused as the new positive test record.

## Proposed write scope — authorization pending

The next controlled run would create only:

1. one new ₹250 INR bank-funded Expense for Alpha;
2. its balanced reversal with the approved Phase 3E.16 reason;
3. one ₹501 INR cash-funded rejection attempt expected to produce zero financial writes.

Expected financial effects:

- positive Expense: two journal lines, debit `5100` ₹250 and credit bank `1120` ₹250;
- reversal: two compensating journal lines, preserving the original posting and audit history;
- successful test Expense status transition: recorded → reversed;
- rejection: no Expense, journal, journal-line, balance, or reversal record;
- bank: ₹17,850 → ₹17,600 → ₹17,850;
- cash: remains ₹500 throughout;
- `exp_0012`, existing journals, balances and Beta records: unchanged.

Physical row effects must be measured by the existing guarded footprint collector during execution. The prior fixture-measurement ceiling is not reused as Expense-write authorization.

## Authorization status

Phase 3E.16 explicitly requires a fresh user authorization for these Expense writes. That authorization has not been granted in this phase, so no API submission, browser submission, posting, reversal or negative test was executed.

## Safety result

- database writes: **0**;
- fixture creation: not required and not attempted;
- source/configuration changes: none;
- migrations/RLS/grants: none;
- staging/commit/push/deployment: none.

## Verdict

**READY — AWAITING EXPENSE WRITE AUTHORIZATION**

The environment is ready for the separately authorized acceptance run, provided the API and browser are both launched with the explicit `eazinvoice_test` configuration and the existing historical records remain untouched.
