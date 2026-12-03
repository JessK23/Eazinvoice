# Phase 3C.58 — PAY-SETTLE-01B Settlement Journal Authority Re-readiness Gate

**Mode:** Read-only architecture/readiness gate  
**Baseline:** `b173acb395af4fffd9840beedc53768408013b15`  
**Decision:** **A — READY FOR PAY-SETTLE-01B IMPLEMENTATION**, with a deliberately narrow eligible settlement class.

## Current chain

```text
Invoice → credit-adjusted A/R → verified provider Payment
→ PAY-ATOMIC → Payment → Customer Advance → Allocation → A/R
→ Provider Clearing 1110 → future settlement journal
→ actual tenant bank → later Banking reconciliation
```

Payment, allocation, receipt-accounting, recovery, provider-evidence, accounting-alignment, and provider-fee authorities are structurally complete. Settlement remains ledger-inert.

## Provider fee authority

The committed authority is `5300 — Payment Provider Fees`, role `provider_fee_expense`, type `expense`, normal balance `debit`. It is tenant-scoped, lifecycle fail-closed, provider-neutral, and must be resolved inside the future settlement transaction. No browser-supplied account may be accepted.

## Safe initial settlement class

PAY-SETTLE-01B may begin with only settlements having:

- authoritative immutable provider evidence and identity;
- completed, non-manual-review accounting migration;
- one supported currency across linked Payments, settlement, and bank;
- active tenant-owned bank destination, not cash and not `1110`;
- active canonical `provider_fee_expense` authority at `5300`;
- reconciled gross/fee/net arithmetic;
- no withholding/TDS;
- no unsupported or opaque adjustment;
- zero provider tax or an explicitly verified zero-tax state;
- no FX;
- eligible captured Payment linkage with no duplicate or over-clearing.

For this class the journal model is:

```text
Dr actual tenant bank                 net amount
Dr 5300 Provider Fee Expense          fee amount
Cr 1110 Provider Clearing             gross amount
```

This is balanced because `net + fee = gross`. It does not alter Payment, Allocation, Customer Advance, A/R, Invoice, or PaymentRequest economics.

## GST, adjustments, and withholding

The repository still lacks verified provider tax-document, jurisdiction, and finality authority. Nonzero or unresolved provider tax must therefore remain accounting-blocked/manual-review. The first journal must not expense unresolved tax into `5300`, infer a GST split, or post Input GST.

Unknown, aggregate-only, reserve/hold, penalty, refund/chargeback, dispute, correction, incentive, rebate, and other unsupported adjustments remain blocked unless a future governed rule authorizes them. Existing refund/reversal authorities remain primary. Withholding/TDS and FX remain unsupported.

This permits the zero-tax/simple subset to proceed without making GST perfection block the entire clearing-to-bank chain.

## Destination and clearing authority

At transaction time, posting must revalidate business ownership, active bank status, genuine bank type, active tenant ledger mapping, currency, and exclusion of `1110`/cash. `1110` is the sole provider-clearing source being extinguished and can never be the destination bank.

## Accounting identity and concurrency

The journal identity should include:

```text
business + provider + merchantAccountId + providerSettlementId
+ accountingAction + accountingVersion
```

Posting must run in one PostgreSQL-authoritative transaction covering eligibility, settlement lock, fee resolution, destination/migration checks, journal uniqueness, journal creation, and settlement status transition. Required protections are row locking or equivalent serialization, journal uniqueness, CAS/version protection where needed, and retry convergence. Process-local locks are insufficient.

## Lifecycle and recovery

Evidence verification remains separate from accounting authorization. The minimum lifecycle should distinguish `not_posted`, `posting`, `posted`, `manual_review`, and retryable failure.

- failure before transaction or rollback: retry;
- journal/status atomic commit: posted;
- crash after journal commit before response: rediscover identity, no duplicate;
- duplicate worker or retry: idempotent result;
- invalid bank/fee authority/migration/tax/adjustment: block/manual review;
- conflicting evidence after posting: terminal conflict, never rewrite the journal;
- closed period: block under period authority.

## Payment linkage and reporting

Linked captured Payments must establish the gross clearing amount. Duplicate IDs, duplicate settlement linkage, incompatible provider/business/currency, gross above eligible clearing, and invalid refunded/reversed conditions must fail closed. Multiple Payments are allowed only when explicitly evidenced and within eligible clearing.

Successful posting should reduce `1110` by gross, increase actual bank by net, and increase `5300` by fee. It must leave A/R, Customer Advances, Invoice, Payment, Allocation, and PaymentRequest unchanged. Banking must remain untouched: no statement import or automatic reconciliation match.

## Security and tests

Operators may retry eligible evidence but may not declare success, alter provider economics, choose accounts, invent tax, bypass migration/destination validation, or mark a settlement posted directly.

Required implementation tests cover double-entry arithmetic, 1110/bank/5300 effects, zero fee, duplicate/concurrent invocation, crash recovery, invalid authorities, tenant/currency/linkage/over-clearing failures, refund/reversal interaction, unsupported GST/adjustments/TDS, legacy evidence, migration review, reporting, and Banking inertness.

## Verification and decision

The relevant serial suite passed **94/94**. Lint, build, PostgreSQL state verification, PostgreSQL report verification, and diff checks passed. Live PostgreSQL settlement concurrency and live Razorpay settlement evidence remain unverified.

**Selected next package:** `PAY-SETTLE-01B — Provider Settlement Accounting Authority`.

Implementation is authorized only for the narrow simple-settlement class above. GST-bearing, withholding-bearing, unsupported-adjustment, legacy-incomplete, ambiguous, and non-final settlements remain ledger-inert.

## Roadmap

1. PAY-SETTLE-01B narrow settlement journal authority.
2. Provider tax-document/GST authority and tax-bearing settlement extension.
3. Settlement-to-Banking linkage and reconciliation.
4. Live PostgreSQL/provider operational verification.

**No production code, staging, commit, or push was performed by this gate.**
