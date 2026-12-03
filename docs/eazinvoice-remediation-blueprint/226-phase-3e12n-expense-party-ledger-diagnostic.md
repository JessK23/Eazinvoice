# Phase 3E.12N — Expense Customer/Vendor and Ledger Resolution Diagnostic

## Verdict

**LEDGER SCOPE DEFECT ONLY**

The Expense flow does not incorrectly use Customer logic for payees. The blocking `5100`/`5300` error is caused by the previously identified ledger-scope resolution inconsistency.

## Files inspected

- `apps/web/dashboard.html`
- `apps/web/dashboard.js`
- `apps/web/expense.html`
- `apps/web/expense.js`
- `apps/api/src/server.js`
- `apps/api/src/index.js`
- `apps/api/src/store.js`
- `apps/api/src/accounting-service.js`
- `apps/api/src/postgres-accounting.js`
- `apps/api/src/postgres-state.js`
- Expense-focused tests and Web exposure tests

## Expense party contract

The Expense form contains no customer selector, vendor selector, `customerId`, `vendorId`, or `payeeId`. It submits:

- `payeeName` — required free-text name
- `description`
- `amount`, `currency`, and `expenseDate`
- `expenseAccountId`
- `bankAccountId`
- workspace context and idempotency key

The UI label is “Payee” / “Who was paid”. It does not load Customers or Vendors to populate Expense creation. This matches the approved direct-paid Expense MVP: a payee may be a supplier, individual, employee, or another legitimate recipient without requiring a Vendor master record.

## Request and persistence trace

The browser submits `payeeName`; the server passes it through the authorized workspace context to `store.createExpense()`. `createExpenseLocal()` validates and persists `payeeName` on the Expense. No customer lookup, vendor lookup, receivable lookup, or payable lookup occurs in that path.

`postExpenseRecorded()` creates the expected direct-paid journal shape:

- Debit: selected eligible Expense account
- Credit: selected eligible actual Bank/Cash ledger

The posting metadata contains the Expense/payee identity, not a Customer or Vendor control-account reference.

Expense reversal follows the same Expense and funding-account identities and does not invoke Customer or Vendor payment logic.

## Cross-workflow comparison

- Sales invoices and customer receipts explicitly use `customerId` and Customer ownership checks.
- Vendor Bills and vendor payments explicitly use `vendorId`, Vendor Bill, payable, and vendor-payment authorities.
- Expense creation does not reuse either party-resolution path.
- The observed error is raised in `resolveExpenseAccounts()` when the state store finds more than one active ledger candidate for the requested Expense code. It is not raised by party validation.

## Confirmed ledger failure

The authenticated PostgreSQL browser run loaded canonical business-scoped options `5100` and `5300`, then the first valid bank-funded submission returned:

```text
HTTP 500 — Expense ledger account is missing or ambiguous.
```

The isolated database contains both legacy owner-scoped and canonical business-scoped rows for the same codes. The listing path selects `company_id = biz_0014`; the state-based Expense resolver sees competing representations and requires exactly one candidate. Therefore the failure is a **ledger scope/resolution defect**, not a Customer/Vendor mismatch.

## Minimal correction direction

Continue with the shared ledger authority correction from Report 225:

1. Resolve Expense accounts using the authorized business scope and one explicit canonical/legacy mapping policy.
2. Keep free-text `payeeName` as the MVP party contract unless a separately approved payee/vendor authority is introduced.
3. Do not add Customer lookup or force every payee into Vendors.
4. Ensure the same resolver is used for Expense create/reversal, bank/cash linkage, settlement, opening balances, and reporting.
5. Preserve posted journals, bank fixtures, and historical account IDs.

## Required regression evidence

- Free-text payee with no Customer or Vendor record remains valid.
- Customer-only and Vendor-only records do not alter Expense posting account resolution.
- Business-scoped `5100` and `5300` are selected uniquely when legacy rows coexist.
- Wrong-business account IDs fail closed.
- Expense posting remains exactly Expense debit → Bank/Cash credit.
- No Customer A/R or Vendor A/P journal lines are created.
- Reversal uses the same resolved ledger identities.

No source, database, staging, commit, push, or deployment changes were made during this diagnostic.

