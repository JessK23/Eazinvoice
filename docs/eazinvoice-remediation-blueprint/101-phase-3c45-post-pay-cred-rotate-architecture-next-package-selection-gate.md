# PHASE 3C.45 — POST PAY-CRED-ROTATE-01A
## Architecture / Next-Package Selection Gate

**Mode:** read-only architectural discovery  
**Baseline:** `915d744e2763bc44a132d142499ac9ebe7d4ed2f`  
**HEAD == origin/main:** confirmed  
**Implementation, staging, commit, and push:** none

## Final verdict

**READY FOR PAY-SETTLE-01 PROVIDER SETTLEMENT / PAYOUT ARCHITECTURE GATE**

## Account 1110 finding

Account `1110` is not currently a pure bank account. The governed chart defines it as:

> `Bank / Payment Clearing` — asset, debit, role `bank_clearing`

The receipt-first customer-payment journal debits `1110` and credits `2110 Customer Advances / Unapplied Customer Receipts`. The same `1110` role is used by legacy invoice payments, customer receipt reversals/refunds, vendor payments, and vendor refund flows.

This makes `1110` a clearing/control asset in the current architecture, despite the word “Bank” in its display name. It represents provider/payment-side value recognized by EazInvoice, not proof that the corresponding amount has reached the merchant’s external bank.

## Why settlement is not implemented yet

The repository does not currently define a durable provider settlement/payout authority containing:

- provider settlement/payout ID and immutable business/merchant lineage;
- settlement batch status and settlement date;
- gross captured amount linked to one or more Payments;
- gateway fee and fee-tax/GST evidence;
- net amount actually deposited to the bank;
- Payment-to-payout allocation or batch linkage;
- idempotent settlement ingestion and reversal/adjustment handling.

The current financial reporting reconciliation check compares captured Payments directly with the `bank_clearing` ledger. That is structurally adequate for the interim clearing model, but it cannot explain Razorpay’s real-world sequence of multiple captures, fees/taxes, and one net bank credit.

## Banking relationship

Banking supports explicit `bank`, `cash`, and `clearing` accounts, statement import, internal transaction derivation, and exact reconciliation matches. However, its internal transactions are sourced from existing journals and there is no canonical provider payout batch that can turn several captured Payments into one net statement credit. Banking therefore must not be extended directly to infer settlement from capture.

## Accounting conclusion

The present receipt-first meaning is:

`captured provider money → Dr 1110 Bank / Payment Clearing → Cr 2110 Customer Advance`

Allocation subsequently moves value from Customer Advance to A/R. This remains compatible with the current payment foundation, but the next accounting layer must distinguish:

`Gateway Clearing → provider fee / fee GST treatment → merchant bank settlement → Banking reconciliation`

No chart, journal, or account-role redesign is authorized by this gate. The treatment of gateway fees, GST on fees, settlement deductions, refunds, chargebacks, and payout adjustments must be settled in the next architecture gate before implementation.

## Existing capability classification

- Provider credential rotation and historical recovery lineage: present and committed.
- Captured Payment identity and PAY-ATOMIC financial completion: present and committed.
- Customer Advance/unapplied receipt authority: present and committed.
- Interim `1110 → 2110` receipt-first accounting: present, but semantically clearing-oriented.
- External provider settlement/payout identity: missing.
- Fee/GST-on-fee accounting authority: missing.
- Payment-to-payout batch linkage: missing.
- Bank statement reconciliation: present, but blocked from accounting-grade provider settlement by the missing payout authority.

## Candidate ranking

1. **PAY-SETTLE-01 — Provider Settlement/Payout Architecture Gate**: selected; defines the missing economic and accounting authority before code changes.
2. **PAY-NOTIFY-01 — PaymentRequest Delivery Authority**: useful but not an accounting prerequisite.
3. **PAY-QR-UPI-01 — Dynamic QR/UPI Readiness**: additional collection surface; should follow settlement semantics.
4. **BANK-PAY-RECON-01 — Payment-to-Bank Reconciliation**: blocked until payout batches and net settlement identity exist.
5. **PAY-FEE-01 — Gateway Fee/GST Accounting**: must be resolved within or immediately after settlement architecture, using authoritative provider evidence.

## Required next gate questions

The PAY-SETTLE-01 gate should determine whether settlement records are a new canonical domain or an extension of existing bank/reconciliation records; define gross/fee/GST/net amounts; establish provider payout identity and idempotency; define one-to-many Payment-to-payout linkage; specify settlement and fee journal transitions; preserve the distinction between captured money and bank receipt; and define refund, chargeback, adjustment, and cross-business isolation rules.

## Files changed

Only this report was created. Existing Android modifications and unrelated untracked workspace artifacts remain untouched. No production code, tests, or prior reports were modified.
