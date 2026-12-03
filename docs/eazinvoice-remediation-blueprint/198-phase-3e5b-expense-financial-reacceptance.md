# Phase 3E.5B — Independent Expense Financial Re-Acceptance

## Verdict

**READY TO COMMIT — LIVE POSTGRESQL VERIFICATION OUTSTANDING**

The source-level Expense safeguards are accepted. The absence of live PostgreSQL persistence and multi-process execution remains an explicit runtime limitation and is not represented as passed evidence.

## Scope reviewed

The review covered the complete Expense candidate, including the corrections from 3E.5A and 3E.5A-1:

- reconciliation-state protection for Expense reversal;
- mandatory nonblank reversal reason;
- cash-only available-balance enforcement;
- bank-funded Expense non-regression;
- idempotency and rollback behavior;
- business, workspace, role, account, currency, and accounting-period validation.

## Cash authority and concurrency

Cash eligibility is derived from the persisted bank-account classification and linked ledger account. Available cash is calculated from the authoritative posted ledger balance through the Expense date, with the existing opening-balance authority included without double-counting a posted opening-balance journal.

The PostgreSQL persistence path is concurrency-safe at source level: `withAuthoritativeStateMutation` opens a database transaction, obtains a transaction-scoped advisory lock, reloads the state with `FOR UPDATE`, runs the cash check and Expense/journal mutation against that authoritative snapshot, and persists the resulting state before commit. Therefore two different cash-funded requests cannot both pass against the same stale state on this path. The in-memory adapter does not constitute live multi-process evidence.

Insufficient, zero, or negative available cash rejects before the Expense collection is appended or the journal is posted. Exact available cash is accepted. Bank-funded Expenses do not receive the cash-specific restriction.

## Prior safeguards

Reversal of an actively reconciled Expense remains rejected by the ordinary Expense reversal authority. Every reversal requires a meaningful reason, and failed validation leaves the original Expense, reversal collection, and journals unchanged.

## Verification

- Focused Expense suite: **9 passed, 0 failed**.
- Combined Expense, Banking, provider-settlement, and accounting regressions: **25 passed, 0 failed**.
- `npm run lint`: passed.
- `npm run build`: passed.
- Changed-module syntax checks: passed.
- `git diff --check`: passed; only LF/CRLF normalization warnings were emitted.
- Live PostgreSQL persistence/reload: **unverified** because the environment cannot connect to `localhost:5432`.
- Live multi-process concurrency: **unverified** for the same environment reason.

## Approved implementation boundary observed

- `apps/api/src/store.js`
- `apps/api/src/bank-reconciliation-service.js`
- `tests/expense-accounting.test.js`
- Report 197 is the implementation report; this Report 198 is acceptance evidence.

No staging, commit, push, deployment, or production database change was performed during this acceptance.
