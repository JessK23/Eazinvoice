# Phase 3E.16H — Rollback-Only PostgreSQL Write-Ceiling Calibration

## Scope

One authorized rollback-only calibration was executed against local PostgreSQL `eazinvoice_test` as role `eazinvoice_test_runtime`. No browser acceptance, production access, fixture creation, or persistent financial mutation was performed.

## Database identity

- Database: `eazinvoice_test`
- Role: `eazinvoice_test_runtime`
- PostgreSQL: 17.11
- Business: `biz_0020`
- Actor: `usr_0020`
- Bank: `bacc_0013` → `acct_0153`
- Cash: `bacc_0014` → `acct_0154`

## Executed rollback-only sequence

1. Created a synthetic INR 250 bank-funded Expense through the real store/API persistence path.
2. Flushed the transaction-scoped persistence adapter.
3. Reversed only that synthetic Expense and flushed again.
4. Attempted one INR 501 cash-funded Expense; it was rejected with `Cash balance is insufficient for this Expense. Available: 500.`
5. Rolled back the enclosing PostgreSQL transaction.

Synthetic IDs observed inside the transaction were `exp_0013` and `exprev_0005`; neither is persistent.

## Measured footprint

| Operation | Row effects | DML statements | Result |
|---|---:|---:|---|
| Posting delta | 1,427 | measured within shared transaction | Executed and flushed |
| Reversal delta | 1,468 | measured within shared transaction | Executed and flushed |
| Cash rejection delta | 0 | no financial persistence | Rejected |
| Combined sequence | 2,896 | 1,638 | Rolled back |

The combined footprint contained 1,405 inserts, 1,362 deletes and 129 unclassified effects. The largest table-level effects were serialized/projection replacement: `eazinvoice_records` (791 inserts / 758 deletes), `eazinvoice_ledger_accounts` (400 / 400), `eazinvoice_journal_lines` (82 / 78), `eazinvoice_journal_entries` (39 / 37), and `eazinvoice_financial_events` (35 / 33). This is write amplification from rebuilding persisted projections, not evidence of committed duplicate financial records.

## Independent post-rollback verification

Using a separate read-only service-context connection after rollback:

- `eazinvoice_state_documents`: 1
- `eazinvoice_records`: 365
- `eazinvoice_ledger_accounts`: 200
- `eazinvoice_journal_entries`: 18
- `eazinvoice_journal_lines`: 38
- `eazinvoice_expenses` / `eazinvoice_expense_reversals`: not standalone tables; Expense state is represented in the authoritative state document/records model.
- The primary state document remained the pre-calibration baseline (version 60 in the verified baseline).

The calibration IDs were generated only inside the rolled-back transaction and were not persisted.

## Ceiling verdict

For the verified current baseline and exact tested paths, use separate ceilings of **1,427 row effects for posting** and **1,468 row effects for reversal**. The rejected cash path requires a zero-write assertion, not a financial-write ceiling.

These are baseline-specific measured ceilings. Because the persistence layer rewrites serialized/projection rows, they must not be generalized to a different database baseline without recalibration. The existing pre-commit guard remains required for the later authorized acceptance run.

## Final verdict

**POSTING AND REVERSAL CEILINGS ESTABLISHED — ROLLBACK VERIFIED — READY FOR SEPARATE LIVE ACCEPTANCE AUTHORIZATION.**

No commit, push, deployment, or production database access occurred.
