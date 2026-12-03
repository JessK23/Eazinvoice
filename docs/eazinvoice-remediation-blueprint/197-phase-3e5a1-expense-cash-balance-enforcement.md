# Phase 3E.5A-1 — Expense Cash-Balance Authority and Atomic Enforcement

## Baseline and policy

- Branch: `main`
- Baseline: `814ab49529cb60e9e2085bd46195c58741a44eab`
- `HEAD == origin/main` at the baseline.
- Owner policy approved: cash-funded Expenses may not make authoritative available cash negative; bank-funded Expenses retain existing behavior.
- No staging, commit, push, deployment, production migration, or production database write was performed.

## Authority and classification

The existing persisted bank-account and ledger-account records are used. A cash Expense must reference an active business bank account whose linked ledger account is an active debit-normal asset with `bankAccountType: "cash"`. Clearing accounts, including account 1110, remain ineligible through the existing funding-account validation.

Available cash is calculated from posted ledger lines for the business and linked cash ledger account through the Expense accounting date, with the existing bank-account opening balance included when no posted opening-balance journal already represents it. Posted Expense reversals and other posted cash movements therefore affect the same authoritative balance. Drafts, failed events, pending requests, other businesses, and unsupported external balances are excluded.

## Enforcement

Cash sufficiency is checked after all existing validation and idempotency replay checks but before the Expense record is appended or the journal is posted. Insufficient, zero, or already-negative balances reject without an Expense, journal, or ledger mutation. Exact balance is accepted. Bank-funded Expenses do not receive this new cash-specific restriction.

The normal persistence-backed `mutateState` path performs the validation and posting within one authoritative state mutation. The in-memory test path is deterministic but is not claimed as live multi-process locking evidence.

## Preserved safeguards

- Reconciled Expense reversal remains blocked by the existing Banking match guard.
- Expense reversal still requires a nonblank reason.
- Existing authorization, business/currency, period, account eligibility, idempotency, balanced-journal, and rollback behavior remain in place.

## Verification

- Expense focused tests: **9 passed, 0 failed**.
- Combined Expense/Banking/accounting regressions: **25 passed, 0 failed**.
- `npm run lint`: passed.
- `npm run build`: passed.
- JavaScript syntax checks: passed.
- `git diff --check`: passed; only LF/CRLF normalization warnings were emitted.
- Live PostgreSQL persistence and multi-process concurrency: **blocked/unverified** under the known localhost execution restriction. No claim of live concurrency verification is made.
- Full suite: not treated as fully passing because the known Windows localhost HTTP restrictions remain outstanding.

## Changed files

- `apps/api/src/store.js`
- `apps/api/src/bank-reconciliation-service.js` (preserved from 3E.5A reconciliation correction)
- `tests/expense-accounting.test.js`
- `docs/eazinvoice-remediation-blueprint/197-phase-3e5a1-expense-cash-balance-enforcement.md`

## Verdict

**READY FOR INDEPENDENT FINANCIAL RE-ACCEPTANCE**

The cash authority is now implemented narrowly, while live PostgreSQL persistence and multi-process concurrency remain explicit acceptance/runtime gates.
