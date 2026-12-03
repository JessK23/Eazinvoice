# Phase 3E.5A — Expense Financial Safeguard Correction

## Scope

This correction preserves the existing Expense accounting implementation and addresses the independently identified reversal safeguards. No commit, push, deployment, production database write, or PostgreSQL configuration change was performed.

## Corrections implemented

### Reconciled bank transactions

Expense journals are now exposed through the existing Banking internal-transaction projection. The Expense reversal authority checks active `matched` reconciliation records for the Expense or its journal and rejects ordinary reversal when the transaction has already been reconciled. This leaves correction of reconciled banking activity to the established Banking authority.

### Reversal reason

Expense reversal now requires a nonblank, trimmed reason before creating a reversal record or posting a reversal journal. A missing or whitespace-only reason leaves the original Expense and accounting state unchanged.

### Cash balance

No cash-balance enforcement was added. Repository inspection did not identify an existing authoritative policy or primitive that defines when a bank/cash account may or may not go negative. The correction therefore does not invent a universal nonnegative-balance rule. A separately approved cash-balance authority is required before this safeguard can be implemented safely and atomically.

## Tests and verification

- Focused Expense tests: 7 passed, 0 failed.
- Covered mandatory reversal reason and reversal rejection after an active bank reconciliation match.
- JavaScript syntax checks for changed API modules: passed.
- `git diff --check`: passed; Git emitted only existing LF/CRLF normalization warnings.
- Full-suite and live PostgreSQL verification were not represented as passing; the known Windows localhost/PostgreSQL execution limitations remain open.

## Changed files

- `apps/api/src/bank-reconciliation-service.js`
- `apps/api/src/store.js`
- `tests/expense-accounting.test.js`

## Verdict

**BLOCKED — CASH-BALANCE POLICY AUTHORITY REQUIRED**

The reconciliation and reversal-reason corrections are implemented and tested. Phase 3E.5A cannot be declared complete or commit-ready until the owner approves or establishes the existing cash-balance policy and its atomic enforcement authority.
