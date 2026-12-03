# Phase 3E.13Z — Controlled Live Expense Delta Integrated Acceptance

## Final verdict

**EXPENSE ACCEPTANCE FAILED — ACCOUNTING INVARIANT VIOLATION**

## Scope

- Database: `eazinvoice_test`, local PostgreSQL.
- Authorized business: `biz_0020` only.
- Isolation control: `biz_0021`.
- Existing 24 initialization writes were preserved.
- No source, configuration, Git, cleanup, migration or deployment changes were made.

## Completed before failure

The following authorized operations completed successfully:

- `Office Supplies` → `usr_0020:biz_0020:5100`, `expcat_0001`.
- `Provider Fees` → `usr_0020:biz_0020:5300`, `expcat_0002`.
- Duplicate-category rejection.
- Provider Fees inactive/re-activated transitions.
- Alpha bank and cash funding accounts.
- Opening balance: bank ₹20,000, cash ₹10,000, equity ₹30,000.
- Bank Expense `exp_0009`, ₹1,250.
- Cash Expense `exp_0010`, ₹700, and its controlled reversal.
- Bank Expense `exp_0011`, ₹900.
- Bank statement batch/line and reconciliation match.

The accepted logical-write count before the failure was **32**.

## Failure

The manifest required an insufficient-cash rejection of ₹9,500 after a ₹700 cash use, assuming ₹9,300 remained. The cash Expense had already been reversed in the authorized sequence, restoring the cash balance to ₹10,000. The ₹9,500 request therefore succeeded instead of rejecting.

Unexpectedly persisted record:

- Expense: `exp_0012`
- Idempotency key: `reject-cash-3e13z`
- Amount: ₹9,500
- Status: `recorded`
- Additional effect: one financial event, one journal and two journal lines.

This violates the required rejection-only invariant. No automatic cleanup or compensating reversal was performed.

## Post-stop database evidence

Alpha currently contains:

- Categories: 2.
- Bank/cash accounts: 2.
- Opening balance sets: 1.
- Expenses: 4 (`exp_0009`–`exp_0012`).
- Reversals: 1.
- Journals: 6.
- Journal lines: 13.
- Financial events: 5.

Beta remains unchanged:

- Ledger accounts: 0.
- Categories: 0.
- Bank/cash accounts: 0.
- Expenses: 0.
- Journals: 0.

## Browser status

Browser acceptance was not attempted after the negative-case failure. The run stopped immediately as required.

## Required follow-up

Do not delete or reverse `exp_0012` automatically. The remaining acceptance manifest must be reconciled against this new persisted Alpha baseline. The insufficient-cash test must be redesigned or ordered before reversal so that the expected remaining balance is actually ₹9,300, then separately authorized.

No further financial writes are authorized by this report.

