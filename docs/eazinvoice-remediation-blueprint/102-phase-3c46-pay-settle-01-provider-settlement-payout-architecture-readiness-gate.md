# PHASE 3C.46 — PAY-SETTLE-01
## Provider Settlement / Payout Architecture Readiness Gate

**Mode:** read-only architectural discovery  
**Baseline:** `915d744e2763bc44a132d142499ac9ebe7d4ed2f`  
**HEAD == origin/main:** confirmed  
**Production implementation/staging/commit/push:** none

## Final verdict

**READY FOR PAY-SETTLE-01A — PROVIDER SETTLEMENT / PAYOUT IDENTITY AND PERSISTENCE FOUNDATION**

No separate pre-Settlement chart correction is required. The repository already has the necessary accounting distinction, provided Settlement does not treat `1110` as the merchant’s external bank account.

## Account-separation finding

The governed chart defines:

- `1110` — `Bank / Payment Clearing`, role `bank_clearing`, current asset;
- `2110` — `Customer Advances / Unapplied Customer Receipts`, liability;
- separate bank/cash ledger accounts created with distinct account codes (`112x`/`113x` by the current in-memory convention) and explicit `bankAccountType` values.

The current receipt-first entry therefore remains valid as an interim provider-clearing entry:

`Dr 1110 Payment Clearing → Cr 2110 Customer Advance`

Actual settlement must later be represented as a separate transition from clearing to the selected destination bank/cash ledger. Settlement must never post a captured Razorpay amount directly to a bank account merely because the Payment is captured.

## Why no accounting correction precedes the foundation

The accounting service already exposes `1110` through the governed `bank_clearing` role, and Banking can represent explicit `bank`, `cash`, and `clearing` accounts. The apparent naming ambiguity (`Bank / Payment Clearing`) is a semantic/documentation concern, not a reason to rewrite PAY-ATOMIC or receipt-first accounting.

The Settlement implementation must add an explicit destination-account decision and reject ambiguous or missing destination mapping. It must not silently reinterpret `1110` as an external bank account.

## Missing settlement authority

No durable provider settlement/payout entity currently exists. The existing records called “settlements” are payment reversals/refunds and do not represent provider payout batches. The current architecture lacks:

- immutable provider payout/settlement ID scoped to business, merchant, provider, and environment;
- payout lifecycle and settlement date;
- gross captured amount, provider fee, fee GST/tax, adjustment, and net deposited amount;
- currency and provider-side evidence timestamps;
- one-to-many linkage from captured Payments to a payout batch;
- idempotent ingestion and immutable conflict handling;
- explicit destination bank/cash account linkage;
- a safe distinction between provider capture, provider payout, and bank-statement receipt.

## Selected first implementation boundary

**PAY-SETTLE-01A — Provider Settlement/Payout Identity and Persistence Foundation**

This package should establish only the durable settlement authority and its integrity rules:

- provider/business/merchant/environment lineage;
- external payout ID uniqueness and cross-business isolation;
- immutable gross, fee, fee-tax/GST, adjustment, net, currency, and settlement-date evidence;
- Payment-to-payout linkage supporting one payout to many Payments;
- idempotent/replay-safe ingestion and conflict rejection;
- explicit destination bank/cash account reference without posting journals yet;
- compatibility with captured Payment, credential lineage, and recovery authorities.

## Explicitly deferred packages

- settlement journal transition `1110 → actual bank/cash account`;
- gateway fee and GST-on-fee chart/posting policy;
- chargebacks, payout adjustments, and provider dispute accounting;
- bank-statement import/matching changes;
- payout dashboard or new Banking UI;
- QR/UPI and additional collection surfaces.

Those boundaries should follow the persistence foundation as separate acceptance-tested packages so that provider evidence, accounting policy, and bank reconciliation are not conflated.

## Evidence inspected

- `1110` and `2110` governed definitions in `apps/api/src/accounting-service.js`;
- customer receipt, allocation, refund, and reversal journal paths;
- explicit bank/cash/clearing account creation in `apps/api/src/store.js`;
- Bank Reconciliation internal-transaction and statement-matching logic;
- financial reporting checks that currently compare captured payments with `bank_clearing`;
- PostgreSQL accounting/book and financial-sync paths;
- existing tests for Customer Advance, bank reconciliation, settlement-like reversals/refunds, tenant isolation, and financial reporting.

## Conclusion

The accounting foundation is sufficiently separated to begin Settlement Foundation work. The next implementation must begin with provider settlement identity and persistence, not with a chart rewrite and not with direct Banking reconciliation. `1110` remains gateway/payment clearing until a later, explicit settlement journal moves the net amount to an actual bank/cash ledger.
