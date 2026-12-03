# Phase 3E.13W — Controlled Live Expense Integrated Acceptance

## Final verdict

**EXPENSE ACCEPTANCE FAILED — ACCOUNTING INVARIANT VIOLATION**

## Scope and authorization

- Database target: local PostgreSQL `eazinvoice_test` on `::1:5432`.
- Authorized financial business: `biz_0020` only.
- Isolation control: `biz_0021`; no changes detected in the Beta business digest.
- Source baseline: `main`, `fc5b196942249c61cb953f96f94195718a44b4f3`.
- No source, configuration, Git, commit, push, deployment, cleanup, migration rerun, or direct SQL write was performed.

## Execution result

The guarded E2E session replayed the existing Alpha/Beta fixtures and confirmed the expected business IDs. The first authorized accounting-authority initialization for `biz_0020` completed idempotently. The subsequent read returned the expected expense accounts, including canonical identities for `3300`, `5100`, and `5300`.

The first category operation then failed before inserting a category:

```text
Ledger account is missing or ambiguous.
```

The failure was reproduced against the live PostgreSQL-backed application, not a mock.

## Confirmed invariant failure

The accounting accounts read path returned the Alpha ledger projection:

- `usr_0020:biz_0020:3300`
- `usr_0020:biz_0020:5100`
- `usr_0020:biz_0020:5300`

However, the authoritative state loaded by the transaction store contained no `ledgerAccounts` records for `biz_0020`. Therefore the category authority path could not resolve the returned persisted account identity through `resolveBusinessLedgerAccount`.

This is a live accounting-authority/state-projection inconsistency. The safe behavior was observed: category creation rejected before persistence rather than posting against an ambiguous or guessed ledger.

## Writes and preserved state

- Accounting initialization: completed once and remained idempotent on replay; its Alpha ledger projection and authority marker are retained as test evidence.
- Expense categories created: `0`.
- Bank/cash accounts created: `0`.
- Opening balance created: `0`.
- Expenses, financial events, journals and journal lines created: `0`.
- Reversals, statements and reconciliation matches created: `0`.
- Browser mutation phase: not attempted because the API prerequisite failed.
- `biz_0021`: unchanged by the per-stage Beta digest checks.
- No automatic cleanup was attempted.

The authorized run therefore stopped at the first financial prerequisite failure. The 72-write manifest was not consumed; no further writes are authorized by this report.

## Required follow-up

Resolve the shared PostgreSQL/state-store ledger authority synchronization so that the persisted business-owned ledger identities used by account listing are also available to category and Expense posting resolution. Re-run independent acceptance of that correction before resuming any Expense financial writes.

Do not repair this by falling back to account codes, duplicating ledger rows, deleting the initialized fixtures, or posting directly to the database.

## Final output

| Item | Result |
|---|---|
| Database | `eazinvoice_test` verified |
| Alpha target | `biz_0020` only |
| Beta control | `biz_0021` unchanged |
| Financial posting | Not reached |
| Browser acceptance | Not reached |
| Source changes | None |
| Cleanup | None |
| Commit/push/deploy | Not performed |
| Report | `262-phase-3e13w-expense-integrated-acceptance.md` |

