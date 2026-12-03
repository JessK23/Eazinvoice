# Phase 3E.16B — Approved Bank/Cash Balance Policy

## Result

Implemented the approved direct-Expense funding policy: both bank-funded and cash-funded Expenses must not reduce their selected funding account below zero. Exact-balance posting remains permitted.

No live PostgreSQL or production writes were performed. No commit, push, or deployment was performed.

## Correction

The Expense path now derives available funds from the selected business-owned bank/cash ledger and its posted journal history, including the opening balance when no opening-balance journal is present. The same pre-posting check applies to both `bank` and `cash` accounts.

Rejection occurs before the Expense and journal are created. Reversal behavior remains unchanged and restores the original funding effect through a balanced reversal journal.

## Regression coverage

Added coverage for:

- Bank Expense exactly equal to available balance: accepted.
- Bank Expense exceeding available balance: rejected with no additional Expense or journal.
- Existing cash exact-balance and insufficient-balance behavior.

Focused Expense, reporting, and write-ceiling tests: **33 passed, 0 failed**. `git diff --check` passed.

## Remaining acceptance gates

- Concurrent bank/cash spending still requires live PostgreSQL verification under the existing transaction/locking design.
- The previously bounded browser/API acceptance run remains separately authorized and has not been executed here.
- This policy applies to direct-paid Expenses only; other payment workflows retain their own policies.

**Verdict: APPROVED BALANCE POLICY IMPLEMENTED — READY FOR SEPARATE LIVE ACCEPTANCE**
