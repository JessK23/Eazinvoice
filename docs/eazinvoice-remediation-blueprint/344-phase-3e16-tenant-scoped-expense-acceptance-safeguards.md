# Phase 3E.16 — Tenant-Scoped Expense Acceptance Safeguards

## Scope

Implemented only non-mutating acceptance safeguards. No PostgreSQL writes, RLS changes, privilege changes, fixture changes, Playwright financial execution, commit, push, or deployment were performed.

## Changes

Updated `scripts/postgres-readonly-baseline-inspector.mjs` to make its scope explicit:

- verifies `eazinvoice_test` and the expected runtime role;
- verifies tenant-scoped bank and cash balances;
- verifies that the canonical expense ledger account code `5100` and both funding accounts belong to `biz_0020`;
- reports `verificationScope: "tenant-scoped"`;
- reports global state version as intentionally unavailable rather than treating forced service-only RLS visibility as an empty or failed tenant baseline;
- fails closed on identity, balance, ownership, or funding-account mismatches.

The inspector remains SELECT-only and does not call `/accounting/summary` or use an RLS bypass.

Updated `tests/postgres-readonly-baseline-inspector.test.js` to verify the explicit tenant/global distinction and fail-closed ownership checks.

## Acceptance preconditions and postconditions

Before a separately authorized run, the local operator must verify the database identity, actor/business context, bank ₹17,850, cash ₹500, canonical category-to-ledger mapping, same-business funding accounts, absence of a matching acceptance Expense, server-side posting/reversal ceilings, and atomic transaction safeguards.

The controlled run must assert exactly one ₹250 bank Expense, one reversal of that Expense, and one ₹501 cash rejection. It must then verify balanced journals, restored bank balance, unchanged cash, absence of the rejected Expense, preserved historical records, no duplicate reversal, and no Beta-business changes.

## Validation

Focused non-mutating tests passed: **3/3**.

No live financial acceptance was executed. The separate `/books` HTTP 400 issue remains outside this scope.

## Verdict

**READY FOR CONTROLLED ACCEPTANCE**

This verdict authorizes no financial writes by itself. A separate explicit authorization is still required before running the write-capable Playwright sequence.
