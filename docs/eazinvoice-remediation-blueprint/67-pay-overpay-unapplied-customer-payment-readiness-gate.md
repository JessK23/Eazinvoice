# PHASE 3C.21 — PAY-OVERPAY-01 READINESS / ARCHITECTURE GATE

## Genuine Captured Payment, Overpayment, Unapplied Receipt, Late Payment, and Customer Credit Authority

### Baseline

- Branch: `main`
- `HEAD == origin/main == c578876c9a24ec913192ed2ce26955968d18abd3`
- PAY-IDEM-01 and PAY-IDEM-01A are committed and synchronized.
- No files were staged, modified, committed, pushed, cleaned, reset, restored, or deleted by this gate.

### Discovery

EazInvoice has a canonical `state.payments` collection and a separate `state.paymentAllocations` collection. The distinction is real, but current customer Payments are still created through `recordInvoicePayment`, require an Invoice, and are immediately treated as Invoice receipts for balance and Accounting purposes.

`recordInvoicePayment` rejects amounts above the current Invoice balance and rejects an Invoice whose balance is already zero. Therefore the current authority cannot recognize a genuine captured payment that is over the balance, arrives after another channel paid the Invoice, or cannot presently be allocated.

### Current Payment model

Customer Payment records contain `invoiceId`, `businessId`, amount, currency, status, and provider identity where applicable. They do not carry an independent immutable customer/party identity sufficient for an unapplied customer receipt. Vendor Payments are separately Invoice/Vendor-Bill-bound and should not be pulled into this customer-collection design.

Current Invoice payment state sums captured Payments linked by `invoiceId`, caps paid amount at Invoice total, and derives Invoice balance/status. This is suitable for ordinary Invoice-bound receipts but would hide or misrepresent an unapplied excess if reused unchanged.

### Current Allocation model

Payment Allocation already supports partial allocation and derives available Payment capacity as:

```text
canonical Payment amount - active allocations - effective reversals
```

It prevents allocations above Payment capacity or Invoice outstanding, preserves direct Invoice lineage, and uses the authoritative PostgreSQL transaction boundary. It does not currently provide an unbound customer receipt lifecycle or customer-level unapplied balance authority.

### Unapplied Payment authority

The safest direction is to extend canonical Payment with an unapplied-capable customer receipt state, not create a second money store. The derived monetary invariant should be:

```text
unapplied = Payment amount - active allocations - effective reversals
```

The next package must decide and implement the minimum explicit state needed to distinguish an Invoice-bound Payment from a verified customer receipt that is valid but not fully allocated. Persisting a separate `UnappliedPayment` copy would duplicate money authority and is not recommended.

Existing customer credit is not reusable for this purpose. Current `customerCreditBalance` is derived from paid Invoice amounts plus posted Sales Credit Notes exceeding Invoice value; it is not a standalone receipt ledger, has no independent allocation lifecycle, and existing refunds are tied to Credit Notes.

### Customer ownership

Business and workspace are already available. Invoice has `customerId`, but Payment currently relies on `invoiceId` rather than carrying immutable customer ownership. An unapplied receipt must retain at least:

- business and workspace owner;
- customer/contact identity;
- currency;
- provider identity and verified lineage where applicable;
- optional originating Invoice/PaymentRequest lineage;
- immutable receipt amount and status.

If customer identity cannot be established deterministically, the receipt must be held in a manual-review state and must not be auto-applied to another customer.

### Overpayment

For a ₹12,000 verified receipt against ₹10,000 outstanding, the intended architecture is:

```text
Canonical Payment: ₹12,000
Invoice Allocation: ₹10,000
Unapplied/customer balance: ₹2,000
```

The Invoice must not be overpaid and the excess must not become revenue. Current Accounting has only `bank_clearing` and `accounts_receivable` in the captured-payment path; it lacks a demonstrated customer-advance/unapplied-receipt account and posting rule. PAY-OVERPAY-01A must therefore define the liability/advance or equivalent chart-of-accounts treatment before implementation.

### Second genuine Payment

If P1 completes a ₹10,000 request and distinct P2 is genuinely captured, PAY-IDEM correctly keeps P2 as a different Payment. P2 must be recognized, must not reopen or overwrite the request, and must not create another Invoice allocation. It should become a customer-owned unapplied receipt or manual-review item according to the new authority.

### Late Payment

Expiry/cancellation should prevent new provider initiation, not erase money already captured. A verified late Payment must be recognized if provider, business, customer, currency, and PaymentRequest/Invoice lineage are safe. The request should remain terminal once its collection has completed; late recognition must not reopen it.

### Partial allocation

Existing Allocation supports partial application, but direct Invoice-bound Payments are restricted to their original Invoice. A future provider Payment may allocate only the amount currently safe against its bound Invoice. Any remainder remains unapplied. Reallocating remainder to another Invoice requires an explicit customer-owned receipt authority and a deterministic user-confirmed workflow; it must not be inferred from the original PaymentRequest.

### PaymentRequest completion

Collection completion and receivable allocation should be separate concepts. A verified capture matching the PaymentRequest collection amount should consume the PaymentRequest once the canonical Payment is recognized, even if current Invoice outstanding permits only partial allocation. Invoice allocation and unapplied balance then describe where the money went operationally.

The future atomic operation must never complete a request from raw evidence alone. It must first establish the canonical Payment identity, then atomically recognize the Payment, allocate the safe amount, record the remainder, and consume the request exactly once.

### Refunds and reversals

Refund/reversal must operate against canonical Payment authority, not PaymentRequest. Fully or partially unapplied receipts need explicit reversal/refund treatment. Existing Invoice-bound reversal and Credit Note refund behavior cannot safely be assumed to cover unapplied receipts without extension.

### Accounting authority

Current captured-payment posting is:

```text
Dr Bank / Payment Clearing
Cr Accounts Receivable
```

That is correct only when the captured amount is being applied to the Invoice receivable. For unapplied money, the credit side must be a customer advance/unapplied-receipt liability or another explicitly governed account, not A/R and not revenue. Later allocation must move the customer-held amount to A/R without recognizing cash twice. The repository currently does not demonstrate that account or transition authority, so Accounting is a prerequisite within the unapplied-payment package.

### Banking and settlement

Provider capture remains distinct from gateway settlement. PAY-OVERPAY-01 must not add settlement batches, gateway fees, GST on fees, bank transactions, Match/Unmatch, or automatic reconciliation. Unapplied customer ownership can later coexist with settlement lineage without changing the Payment's allocation state.

### Reporting impact

Unapplied amounts require explicit awareness in Payment reports, customer statements, customer-level balances, receivables controls, ageing, and reconciliation. Invoice outstanding must reflect only valid Invoice application. Trial Balance/GL must reflect the chosen advance/unapplied account. P&L should not change merely because cash is captured or later allocated. Existing reports are not currently designed around a standalone unapplied receipt balance.

### Provider event receipts

Provider Payment identity is sufficient to prevent duplicate financial Payment recognition for this package. First-class provider-event receipts remain useful for delivery audit and retry diagnostics but are not required to decide the unapplied amount. They should remain a separate prerequisite or be included only if the later atomic design proves a concrete dependency.

### Future transaction design and concurrency

After provider verification outside the transaction, the authoritative PostgreSQL transaction must reload and lock the relevant state, then re-read PaymentRequest, Invoice, customer, existing provider Payment, active Allocations, and current outstanding. It must atomically choose one of:

- exact/allowed allocation;
- partial allocation plus unapplied remainder;
- fully unapplied customer receipt;
- idempotent replay of an already recognized provider Payment;
- fail-closed/manual review for unsafe lineage.

Payment creation, allocation, unapplied state, Accounting event/journal, and PaymentRequest collection consumption must commit together. Races with duplicate webhooks, a second provider Payment, manual payment, Invoice changes, expiry/cancellation, allocation, and reversal must serialize through the existing PostgreSQL advisory-lock authority.

### Failure matrix summary

| Case | Payment | Allocation | Request | Review |
|---|---|---|---|---|
| Exact capture/outstanding | Recognize | Full | Consume once | No |
| Partial capture | Recognize if provider permits | Captured amount | Collection policy | Usually no |
| Capture exceeds outstanding | Recognize full | Outstanding only | Consume if verified | Excess governed |
| Invoice already paid elsewhere | Recognize | Zero/unapplied | Do not reopen | Yes/automatic unapplied |
| Expired/cancelled request, money captured | Recognize if lineage safe | Safe amount only | Remain terminal | Possible |
| Request already completed, second Payment | Recognize distinct Payment | No second Invoice allocation | Do not reopen | Yes/unapplied |
| Invalid evidence or customer mismatch | No financial recognition | None | No change | Yes |
| Currency/lineage mismatch | No or manual-review recognition | None | No change | Yes |
| Persistence/Accounting failure | Transaction rollback | None | No partial completion | Retry/review |
| Concurrent Invoice change | Re-read and decide atomically | Safe amount only | One terminal result | If ambiguous |
| Later refund/reversal | Reverse canonical Payment | Reverse/recalculate allocation | Request unchanged | If unapplied policy requires |
| Later allocation of unapplied balance | Existing Payment | New governed allocation | No reopening | Audit required |

### Invariants

1. Verified captured money is never silently discarded.
2. One provider Payment identity maps to at most one canonical Payment.
3. Payment existence does not imply full Invoice allocation.
4. Active allocations never exceed Payment amount after reversals.
5. Invoice allocations never exceed authoritative receivable.
6. Unapplied money retains business, workspace, and customer ownership.
7. PaymentRequest Invoice binding never changes to absorb excess money.
8. A second genuine Payment never reopens or overwrites the first.
9. Collection completion and receivable allocation are distinct concepts.
10. Provider capture is not bank settlement.
11. Refund/reversal acts on canonical Payment authority.
12. Later allocation cannot create duplicate cash or Accounting effects.

### Architectural blockers and dependency graph

```text
PAY-IDEM-01 / 01A ✅
        ↓
PAY-OVERPAY-01A — canonical unapplied customer receipt / customer ownership / Accounting foundation
        ↓
PAY-ATOMIC-01 — verified Payment + allocation + request consumption transaction
        ↓
Public Pay Now / QR
        ↓
Gateway settlement
        ↓
Bank reconciliation
```

Provider-event receipts remain a parallel decision point and should not be silently bundled.

### Selected next package

`PAY-OVERPAY-01A — Canonical Unapplied Customer Payment / Customer Credit Foundation`.

This is smaller and safer than immediately implementing atomic completion because the repository currently has no authoritative place for genuine captured money that cannot be allocated. The package must define canonical Payment state, customer ownership, derived unapplied balance, Accounting treatment, reversal/refund behavior, and migration/backward compatibility before adding provider completion effects.

### Allowed implementation boundary

Only the canonical Payment/unapplied customer receipt authority, customer ownership lineage, required Accounting posting transition, persistence/concurrency tests, and focused reporting contracts required to keep existing balances correct. No provider gateway UI or settlement work.

### Forbidden scope

No PAY-ATOMIC-01, PaymentRequest completion, Allocation redesign beyond compatibility, provider event receipts unless separately selected, Pay Now, QR/UPI, settlement, gateway fees/taxes, Banking reconciliation, tiers, Mobile, Android, Eazy, Expense, Quotation, subscriptions, or UI changes.

### Validation evidence

- Relevant serial suites: 222 passed, 0 failed.
- Lint passed.
- Build passed.
- `db:verify-reports` passed.
- `git diff --check` passed.
- No live Razorpay verification was performed.
- No live PostgreSQL concurrency verification was performed.

### Final verdict

**PAY-OVERPAY-01 READINESS GATE COMPLETE — IMPLEMENTATION BLOCKED UNTIL THE UNAPPLIED CUSTOMER PAYMENT AUTHORITY IS DEFINED AND BUILT.**

No production code, tests, or unrelated files were modified by this gate. Report 67 is intentionally untracked and unstaged.
