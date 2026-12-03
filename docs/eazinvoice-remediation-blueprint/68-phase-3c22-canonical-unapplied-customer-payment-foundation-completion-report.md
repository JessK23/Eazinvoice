# PHASE 3C.22 — PAY-OVERPAY-01A

## Canonical Unapplied Customer Payment / Customer Credit Foundation

### Final implementation result

**PHASE 3C.22 — IMPLEMENTATION STOPPED — ARCHITECTURAL PREREQUISITE REQUIRED**

The package was intentionally stopped before production implementation. The existing canonical Payment model can be extended in principle, but the Accounting authority cannot currently post a fully or partially unapplied customer receipt safely.

### Baseline

- Branch: `main`
- `HEAD == origin/main == c578876c9a24ec913192ed2ce26955968d18abd3`
- Nothing staged, committed, pushed, reset, restored, cleaned, or deleted.
- Report 67 remains unmodified, untracked, and unstaged.

### Discovery

The repository has one canonical `state.payments` authority and a separate `state.paymentAllocations` authority. Existing Allocation already derives available Payment capacity from Payment amount minus active allocations and reversals, so a future Payment can conceptually be partially or wholly unapplied.

However, customer Payments currently require Invoice lineage, Invoice balance validation rejects overpayment, and Payment Accounting posts the full captured amount directly from Bank/Payment Clearing to Accounts Receivable.

### Customer ownership and model decision

An unapplied receipt must remain a canonical Payment, not a second financial store. It needs immutable business/workspace/customer ownership, currency, direction, provider identity, and optional Invoice/PaymentRequest lineage. Existing Invoice Payments can retain Invoice-derived customer ownership for backward compatibility.

The unapplied amount should be derived, not duplicated:

```text
unapplied = Payment amount - active allocations - effective reversals
```

### Accounting stop condition

The actual chart of accounts currently defines Accounts Receivable, Bank/Payment Clearing, tax liabilities/assets, Accounts Payable, equity, revenue, and expenses. It does not define a semantically governed customer advance, customer deposit, unapplied receipt, or equivalent current-liability account, nor a posting transition for moving unapplied customer money into A/R later.

The existing customer-credit reporting is derived from Invoice payments plus posted Sales Credit Notes. It is not an unapplied receipt authority and cannot be reused without conflating credit-note corrections with received cash.

Therefore implementation must not:

- post unapplied money to A/R;
- post it to revenue;
- create an arbitrary liability account inside the Payment package;
- create a second receipt store;
- create an Accounting journal outside the existing posting authority;
- or pretend a Payment was allocated when it was not.

### Required prerequisite

The smallest safe prerequisite is:

`ACCT-OVERPAY-01 — Customer Advance / Unapplied Receipt Accounting Authority`

It must define the governed liability/account role, receipt posting, later allocation transition without double cash recognition, reversal/refund treatment, tenant ownership, and reconciliation/reporting controls. Only after that should PAY-OVERPAY-01A extend canonical Payment and Allocation state.

### Deferred Payment foundation behavior

Once the Accounting prerequisite exists, PAY-OVERPAY-01A should support:

- ₹12,000 Payment with ₹10,000 Invoice Allocation and ₹2,000 unapplied;
- fully unapplied genuine customer Payments;
- second genuine provider Payments without reopening PaymentRequest;
- late captured Payments without reopening PaymentRequest;
- customer-safe later allocation;
- derived unapplied capacity;
- canonical Payment reversal/refund compatibility;
- AUTH-01/PostgreSQL transaction safety.

PAY-ATOMIC-01 remains blocked. PaymentRequest completion, provider webhook financial mutation, provider event receipts, settlement, fees, Banking, and UI remain out of scope.

### Evidence

Relevant serial regressions passed: 222/222. Lint, build, report verification, and diff checks passed. No production code or tests were changed in this package.

Live Razorpay and live PostgreSQL behavior were not executed. These are environmental/unverified limitations, not product failures discovered by this gate.

### Files changed

- `docs/eazinvoice-remediation-blueprint/68-phase-3c22-canonical-unapplied-customer-payment-foundation-completion-report.md`

Report 67 and all production files remain untouched. The report is untracked and unstaged.

### Proposed dependency sequence

```text
PAY-IDEM-01 / 01A ✅
        ↓
ACCT-OVERPAY-01 — customer advance/unapplied receipt Accounting authority
        ↓
PAY-OVERPAY-01A — canonical Payment unapplied foundation
        ↓
PAY-ATOMIC-01 — verified Payment + Allocation + PaymentRequest completion
```

### Final verdict

**PHASE 3C.22 — IMPLEMENTATION STOPPED — ACCOUNTING PREREQUISITE REQUIRED**

No staging, commit, or push was performed. PAY-ATOMIC-01 was not started.
