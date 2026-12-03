# PHASE 3C.23 — ACCT-OVERPAY-01 READINESS GATE

## Customer Advance / Unapplied Receipt Accounting Authority

### Baseline and scope

- Branch: `main`
- `HEAD == origin/main == c578876c9a24ec913192ed2ce26955968d18abd3`
- Reports 67 and 68 remain untouched, untracked, and unstaged.
- No production code, tests, or unrelated files were modified.
- This report is the only artifact created by the gate.

The gate is read-only. It does not implement ACCT-OVERPAY-01A, PAY-OVERPAY-01A, or PAY-ATOMIC-01.

### Existing Accounting authority

Accounting is centralized in `accounting-service.js`. The repository has canonical ledger accounts, financial events, journals, journal lines, balanced-journal validation, source linkage, and idempotent financial events. Store mutation functions invoke this authority rather than maintaining a second ledger.

Existing system accounts include Accounts Receivable (`1100`), Bank / Payment Clearing (`1110`), Accounts Payable, tax accounts, equity, revenue, and expenses. No Customer Advance, Customer Deposit, Unapplied Receipt, or equivalent current-liability system account exists.

### Payment Clearing and A/R

Captured Invoice Payment posting currently records:

```text
Dr Bank / Payment Clearing
Cr Accounts Receivable
```

This is correct only when the payment reduces an Invoice receivable. Razorpay capture remains distinct from future gateway settlement; Payment Clearing is the appropriate existing capture-side asset boundary.

The current Invoice Payment path rejects overpayment and requires Invoice lineage. Allocation currently enforces capacity and Invoice outstanding but creates no Accounting journal. Consequently, a later Allocation cannot currently transfer an unapplied liability into A/R.

### Customer Credit

Existing `customerCreditBalance` is derived from Invoice payments plus posted Sales Credit Notes exceeding Invoice value. A Credit Note is seller-originated receivable adjustment; a Customer Advance is customer-originated money held pending application. They must remain separate authorities. Existing Credit Note refund logic cannot be reused as the unapplied-receipt refund authority.

### Customer Advance / Unapplied authority gap

The missing authority is a liability account and source-linked posting contract for customer-owned money received before valid Invoice application. A generic GL balance is insufficient: the canonical Payment must retain customer, business, workspace, currency, and provider lineage so the customer-level subledger can later allocate or refund the amount safely.

### Selected account classification

Add one governed system account under Current Liabilities, semantically named Customer Advances / Unapplied Customer Receipts. The exact code must follow the repository’s account-code governance during implementation; this gate does not invent a code. It must not be Revenue or Accounts Receivable.

### Selected accounting model: receipt-first

The target model is receipt-first for new unapplied-capable customer receipts:

```text
Receipt recognition:
  Dr Bank / Payment Clearing
  Cr Customer Advances / Unapplied Receipts

Later Invoice allocation:
  Dr Customer Advances / Unapplied Receipts
  Cr Accounts Receivable
```

This is preferable to split-at-receipt posting because it gives every captured Payment one idempotent receipt journal, naturally supports zero allocation, late capture, second genuine Payments, partial allocation, later application, and refund of the remaining advance. It also prevents cash from being recognized again when Allocation occurs.

Existing historical Invoice Payments may retain their established direct A/R posting for backward compatibility. New unapplied-capable/provider completion flows must use the receipt-first contract; the implementation must not rewrite historical journals.

### Customer subledger

New unapplied-capable Payments require immutable customer ownership, business/workspace scope, currency, canonical provider identity, optional Invoice/PaymentRequest lineage, and source Payment identity. Allocation must require customer, business/workspace, and currency compatibility. A receipt with unresolved customer identity must be manual-review-only and not auto-applied.

### Currency

Customer Advance and unapplied balances are currency-specific. Allocation requires exact currency match. The repository does not demonstrate FX or multi-currency accounting support; ACCT-OVERPAY-01A should preserve the existing currency limitation and reject unsupported cross-currency application.

### Journal idempotency

Receipt journal idempotency must be keyed by canonical Payment ID. Allocation transition journals must be keyed by canonical Allocation ID. Reversal/refund journals must be keyed by reversal/refund ID. PaymentRequest is not a journal source and must not independently create Accounting entries.

### Atomicity and concurrency

The future financial mutation must use the existing PostgreSQL transaction/advisory-lock and authoritative reload boundary. Receipt recognition, Payment state, Allocation, unapplied balance derivation, Accounting events/journals, Invoice effects, and eventual PaymentRequest consumption must not partially commit. Provider verification remains outside the database transaction.

Concurrent allocations, duplicate webhooks, second Payments, Invoice changes, and refund/allocation races require authoritative rereads and fail-closed decisions.

### Refunds and reversals

- Fully unapplied refund: reverse the Customer Advance receipt against Payment Clearing/settlement authority.
- Partial unapplied refund: consume only remaining unapplied capacity.
- Allocated refund/reversal: use the established Payment/reversal and receivable correction authority.
- A refund must never reopen PaymentRequest or create a second Payment.

Existing reversal/refund implementations are Invoice/Credit Note-oriented and require a later compatibility extension for unapplied receipts.

### PaymentRequest and settlement boundary

PaymentRequest remains lifecycle intent, not Accounting authority. PAY-ATOMIC-01 will later verify provider evidence, recognize the canonical Payment, allocate where valid, post receipt/allocation Accounting, and consume the request atomically.

Provider capture, gateway settlement, and bank statement reconciliation remain separate stages. No settlement batches, gateway fees, GST on fees, Banking Match/Unmatch, or automatic reconciliation belong in ACCT-OVERPAY-01A.

### Reporting implications

- Trial Balance and Balance Sheet: Customer Advances appear as current liabilities.
- A/R and ageing: unapplied receipts do not reduce Invoice outstanding until allocation.
- P&L: unapplied receipts do not create income.
- Customer statements: show receipt, allocation, and remaining advance.
- Payment reports: expose amount, allocated amount, and unapplied amount.
- General Ledger: preserve source Payment/Allocation IDs and idempotency.
- Banking/reconciliation: remain settlement-oriented and separate from customer allocation.

### Historical compatibility and opening balances

Existing Invoice-bound Payments and their journals remain valid; no destructive backfill is required. New Customer Advance opening balances are not required for the first implementation if the system only supports prospective receipts, but opening-balance support becomes necessary before migrating or importing historical customer advances.

Tax authority remains Invoice-based. No GST or tax policy should be inferred from receipt recognition in this package.

### Failure matrix

| Case | Financial state | Journal/result | Package |
|---|---|---|---|
| Fully unapplied receipt | Payment + full advance | Dr Clearing / Cr Advance | ACCT + Payment foundation |
| Partial allocation | Payment, allocation, remaining advance | Receipt journal plus Advance→A/R transition | ACCT + Payment foundation |
| Fully allocated new receipt | Payment + allocation | Receipt then Advance→A/R | ACCT + Atomic |
| Overpayment | Full Payment, capped Invoice allocation, excess advance | No A/R over-credit | Payment foundation |
| Second genuine Payment | Distinct Payment, unapplied | Separate receipt journal | Atomic/Payment |
| Late Payment | Recognize if lineage safe | Receipt-first; request stays terminal | Atomic |
| Wrong customer/currency | No allocation | Fail closed | Payment/Allocation |
| Capacity/balance excess | No invalid allocation | Fail closed or leave advance | Payment foundation |
| Duplicate Payment | Existing Payment replay | No duplicate journal | PAY-IDEM |
| Duplicate Allocation | Existing Allocation replay | No duplicate transition journal | Allocation/Atomic |
| Persistence/journal failure | Transaction rollback | No false success | AUTH-01/Atomic |
| Unapplied refund | Reduce advance and Payment availability | Reversal/refund journal | Later Payment package |
| Refund/allocation race | Serialize and reread | One valid outcome | Atomic |
| Provider capture before settlement | Clearing asset | No bank settlement claim | Separate settlement |
| Historical Payment | Existing direct A/R semantics | No rewrite | Compatibility |

### Accounting examples

#### A. ₹10,000 fully unapplied gateway Payment

```text
Payment: ₹10,000; Allocation: ₹0; Unapplied: ₹10,000
Dr Bank / Payment Clearing       ₹10,000
Cr Customer Advance              ₹10,000
```

No A/R, revenue, PaymentRequest reopening, or settlement effect.

#### B. ₹10,000 fully allocated Invoice Payment

For the new receipt-first model:

```text
Receipt:  Dr Clearing ₹10,000 / Cr Customer Advance ₹10,000
Allocate: Dr Customer Advance ₹10,000 / Cr A/R ₹10,000
```

Historical direct A/R Payment journals remain unchanged.

#### C. ₹12,000 Payment against ₹10,000 Invoice

```text
Receipt:  Dr Clearing ₹12,000 / Cr Customer Advance ₹12,000
Allocate: Dr Customer Advance ₹10,000 / Cr A/R ₹10,000
Remaining Customer Advance: ₹2,000
```

#### D. ₹12,000 initially unapplied, then ₹10,000 allocated

The same receipt-first journals apply; no second cash debit is posted. The remaining Customer Advance is ₹2,000.

#### E. ₹2,000 refund from remaining unapplied amount

```text
Dr Customer Advance ₹2,000
Cr Clearing/settlement authority ₹2,000
```

The exact credit account depends on settlement state and existing refund authority.

#### F. ₹10,000 second genuine Payment after Invoice payment

Recognize a second canonical Payment and post it to Customer Advance. Do not reopen PaymentRequest or create another A/R reduction.

#### G. Late capture after expired/consumed PaymentRequest

If evidence and customer lineage are valid, recognize receipt to Customer Advance and allocate only what is safe. Keep the PaymentRequest terminal; do not initiate or reopen collection.

### Selected next package

`ACCT-OVERPAY-01A — Customer Advance / Unapplied Receipt Ledger Foundation`.

This is the smallest independently testable package: governed liability account, receipt-first posting primitive, source/idempotency contract, customer subledger linkage, allocation transition primitive, and reversal/refund compatibility tests. PAY-OVERPAY-01A follows it; PAY-ATOMIC-01 remains later.

### Proposed implementation boundary

Likely files, subject to implementation discovery:

- `apps/api/src/accounting-service.js`
- `apps/api/src/store.js` only if source/account transitions require it
- `apps/api/src/financial-reporting-service.js` only for required liability/report contracts
- focused Accounting/payment tests
- Report 70 completion report

No changes to Reports 67–69, Android, Mobile, Banking UI, settlement, or provider workflows.

### Environmental limitations

No live Razorpay or live PostgreSQL verification was performed. Existing local validation infrastructure remains separate from this architectural conclusion.

### Final verdict

**PHASE 3C.23 — ACCOUNTING ARCHITECTURE DEFINED — READY FOR ACCT-OVERPAY-01A IMPLEMENTATION**

No production code, tests, existing reports, or unrelated files were modified. Report 69 is untracked and unstaged.
