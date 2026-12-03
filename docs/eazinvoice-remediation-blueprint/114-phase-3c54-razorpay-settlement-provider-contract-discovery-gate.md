# Phase 3C.54 — PAY-SETTLE-PROVIDER-CONTRACT-01
## Razorpay Settlement / Payout Evidence Contract Discovery Gate

**Mode:** Read-only provider-contract and repository architecture discovery  
**Baseline:** `49f80b98def61a533084b923c056ba39dd771a44`  
**Decision:** **B — READY FOR NARROW PROVIDER SETTLEMENT ADAPTER FOUNDATION FIRST**

## PHASE:

3C.54 — determine the current Razorpay contract for Payment → settlement/payout → fee/tax → bank deposit before designing accounting evidence around assumptions.

## BASELINE:

- Branch: `main`
- `HEAD == origin/main == 49f80b98def61a533084b923c056ba39dd771a44`
- Staging index: empty.
- Report 113 was not modified.
- No production code, migration, prior report, Android file, or unrelated artifact was modified.

## REPOSITORY PROVIDER INTEGRATION:

The repository contains business-scoped Razorpay credentials and credential-version recovery, Orders/payment intent creation, payment identifiers (`providerPaymentId`/`providerOrderId`), payment webhooks and recovery inboxes, PAY-ATOMIC completion, and accounting-inert `ProviderSettlement` persistence.

`ProviderSettlement` is currently created from an application input object. No repository Razorpay payout/settlement API client, settlement webhook adapter, settlement report importer, provider tax-invoice importer, UTR mapper, or destination-bank resolver was found.

The current settlement record stores provider/business/merchant identity, payout ID, gross, fee, aggregate fee tax, adjustment, net, currency, date, Payment links, destination account ID, fingerprint, and `accountingStatus: "not_posted"`.

## RAZORPAY SETTLEMENT IDENTITY:

### Officially established

Razorpay’s Payments Dashboard documentation confirms that a Payment can show settlement details and that a settlement has a `settlement_id` visible from the Payment details view. Razorpay’s official Dashboard material also describes settlements as bulk settlement of captured payments and reports containing transactions with corresponding settlement IDs.

Sources:

- [Razorpay Payments Dashboard actions](https://razorpay.com/docs/payments/payments/dashboard/)
- [Razorpay Dashboard settlement and reports overview](https://razorpay.com/blog/how-to-use-razorpay-dashboard/)

### Not established for standard Payments API

The current official public material reviewed does not establish a standard merchant-Payments endpoint and response contract that independently retrieves a settlement by ID with all accounting fields. This remains **UNVERIFIED**.

Do not confuse:

- Payments settlement;
- Razorpay Route recipient settlement;
- RazorpayX payout;
- customer Payment or Order.

## SETTLEMENT API:

### Standard merchant Payments

**UNVERIFIED.** Official documentation reviewed establishes Dashboard settlement details and reports, but not a complete standard merchant settlement REST contract suitable for automatic ingestion.

### Razorpay Route

Razorpay documents `GET /v1/transfers?recipient_settlement_id=:id`. The response includes transfer source, amount, currency, settlement status, recipient, and reversal fields. The settlement ID is obtained from a `settlement.processed` webhook. This is Route/linked-account functionality, not evidence that the standard merchant Payments account has the same endpoint or payload.

Source: [Razorpay Route — Fetch transfers for a settlement](https://razorpay.com/docs/api/payments/route/fetch-transfers-for-a-settlement/)

### RazorpayX

Razorpay documents `GET /v1/payouts?account_number=...` for RazorpayX payouts and explicitly advises using payout webhooks for status changes. This is a separate RazorpayX payout product and must not be used as the merchant Payments settlement contract.

Source: [RazorpayX — Fetch all payouts](https://razorpay.com/docs/api/x/payouts/fetch-all/)

## SETTLEMENT WEBHOOKS:

The current official standard Payments webhook page lists `payment.authorized`, `payment.captured`, and `payment.failed`; it does not establish a standard merchant settlement webhook in the reviewed material.

The `settlement.processed` reference appears in the Route transfer documentation, while `payout.processed`, `payout.updated`, and `payout.reversed` are documented for RazorpayX payouts. These must not be treated as standard Payments settlement events without product/account confirmation.

Source: [Razorpay Payments webhooks](https://razorpay.com/docs/payments/payments/dashboard/)

Recommended architecture remains: provider notification or report availability triggers enrichment; fetched/report evidence is authoritative; no webhook alone posts accounting.

## PAYMENT → SETTLEMENT LINKAGE:

Official Razorpay Dashboard material establishes that settlement reports contain transactions and corresponding settlement IDs. That supports a report-level Payment-to-settlement linkage. The public standard Payments API contract for retrieving that same relationship programmatically was not established and remains **UNVERIFIED**.

Dates, amounts, or settlement windows alone are not sufficient for linkage. The future adapter must require provider transaction/payment identity or an imported report row with settlement ID and immutable source provenance.

## GROSS / NET:

Official Dashboard material confirms settlement breakdowns can show fees and tax and that settlement reports support reconciliation. It does not establish, from the reviewed standard Payments API documentation, a complete machine-readable field/sign contract for gross, fee, tax, adjustments, and net.

The repository’s current equation is an application-level assumption:

```text
net = gross - fee - aggregate tax + aggregate adjustment
```

It must remain untrusted until a provider response/report schema is mapped. Amounts are documented in minor units for the Route transfer API, but standard merchant settlement amount semantics need provider-contract confirmation.

## PROVIDER FEES:

Razorpay’s official Dashboard material says settlement details and reports expose fees and tax information. The reviewed documentation does not establish whether standard merchant fee evidence is available through a supported API, report field schema, or only Dashboard/report export for the exact account product.

Therefore fee evidence is **AVAILABLE in Dashboard/report concept**, but API granularity, reversals, fee basis, and immutable finality are **UNVERIFIED**. It is not yet safe to post a provider-fee journal automatically.

## GST / TAX:

The reviewed official material establishes aggregate “fees and tax” visibility in settlement details, but does not establish standard merchant Payments fields for CGST, SGST, IGST, taxable fee, provider GSTIN, merchant GSTIN, place of supply, or tax invoice identity.

Classification:

| Evidence | Status | Surface | Accounting authority |
|---|---|---|---|
| Aggregate fee tax | Documented concept | Dashboard/settlement details | Not enough alone |
| CGST | Unverified | No reviewed standard API contract | Cannot post |
| SGST | Unverified | No reviewed standard API contract | Cannot post |
| IGST | Unverified | No reviewed standard API contract | Cannot post |
| Taxable fee | Unverified | No reviewed standard API contract | Cannot post |
| Provider GSTIN | Unverified | Dashboard/account context may exist | Needs evidence |
| Merchant GSTIN | Unverified in settlement payload | Account/configuration | Needs mapping |
| Place of supply | Unverified | No reviewed settlement contract | Cannot infer |
| Tax invoice number/date | Unverified | Separate provider tax document likely required | Separate authority |

No CGST/SGST split may be derived by dividing aggregate tax.

## TAX INVOICE:

No current official provider API/documentation was found in this discovery that establishes a machine-readable merchant fee tax-invoice endpoint, invoice identity, component breakdown, or correction lifecycle for standard Payments settlements. This is **UNVERIFIED** and should be treated as a separate evidence authority.

Architecture consequence: settlement evidence may establish gross/fee/net, while Input GST may require a separate provider tax-invoice evidence record. Do not force GST recognition into settlement posting until the provider tax document contract is confirmed.

## ADJUSTMENTS:

The reviewed material does not establish a standard merchant settlement API schema for typed refunds, chargebacks, disputes, holds/releases, reserves, corrections, or other adjustments. Official Dashboard material describes refunds and disputes as separate concepts, but that does not establish how they appear in settlement evidence.

Unknown adjustment types must remain `manual_review`. A provider report/import row with explicit transaction identity and adjustment type is required before an adjustment can affect accounting.

## TDS / WITHHOLDING:

No reviewed official standard Payments settlement contract establishes TDS, withholding, or statutory deduction fields for this integration. This is **UNVERIFIED**. Do not encode fictional TDS fields or hide deductions inside aggregate adjustment.

## REFUNDS / CHARGEBACKS:

Razorpay official material documents refunds and disputes as distinct Payment/Dashboard concepts. The repository already has refund/reversal authority. Settlement ingestion must link any provider refund/chargeback adjustment to that existing Payment/refund/provider-event identity and must not recreate the same economic effect.

The timing and exact settlement-report representation of refunds or chargebacks is not established by the reviewed standard Payments API documentation; it requires provider report/API confirmation during adapter implementation.

## DESTINATION BANK:

Official Dashboard material says settlements are made to the bank account submitted to Razorpay during KYC and that settlement-account details are managed in the Dashboard. It does not establish a standard settlement API payload that exposes a deterministic bank account ID/IFSC suitable for automatic mapping to an EazInvoice BankAccount.

Destination mapping therefore requires explicit administrator mapping or a verified provider account reference. EazInvoice must never select a bank from amount/date or a guessed provider destination. RazorpayX payout `fund_account_id`/UTR fields are not standard Payments settlement evidence.

## UTR:

UTR is documented for RazorpayX `payout.processed` webhook payloads, but standard merchant Payments settlement UTR availability and API field contract were not established here. Treat merchant-settlement UTR as **UNVERIFIED** until confirmed for the exact Razorpay product/account.

## TIMING:

Official material establishes that captured Payments settle later, in bulk according to the merchant’s settlement schedule, and that settlement details/reports are separate from capture. It also documents asynchronous webhook behavior for Payments. Exact merchant settlement lifecycle timestamps, UTR timing, report availability, and fee-tax invoice timing require product-specific confirmation.

## CREDENTIAL / API ACCESS:

The repository has business Razorpay merchant credentials with versioned credential recovery. It does not establish that these credentials have settlement-report/API permissions, nor whether additional enablement, dashboard role, OAuth, or product access is needed.

RazorpayX credentials/account identifiers and Payments merchant credentials must remain separate. No live provider call was attempted.

## PROVIDER API AVAILABILITY MATRIX:

| Evidence | Available? | Surface | Identity | Granularity | Authoritative? | Notes |
|---|---|---|---|---|---|---|
| Settlement ID | Yes, conceptually | Dashboard/report; Route webhook | `settlement_id` / `recipient_settlement_id` | settlement | Yes when provider record/report | Standard Payments API unverified |
| Settlement status | Dashboard/report concept | Dashboard; Route docs | settlement ID | settlement | Provider evidence | Standard Payments API unverified |
| Settlement amount | Dashboard/report concept | Dashboard/report | settlement ID | settlement | Provider evidence | Exact field contract unverified |
| Currency | Documented for Route transfers | Route API | settlement/transfer | transfer | Yes for Route | Standard merchant contract unverified |
| Payment IDs | Report linkage concept | Settlement report/Dashboard | payment + settlement IDs | transaction | Yes if report row | API retrieval unverified |
| Order IDs | Payment/order entities | Payments API/Dashboard | order/payment ID | payment | Yes for payment | Settlement inclusion mapping unverified |
| Gross amount | Settlement breakdown concept | Dashboard/report | settlement ID | settlement | Provider evidence | API field unverified |
| Provider fee | Fees documented conceptually | Dashboard/report | settlement ID | settlement/transaction | Provider evidence if report | Schema/granularity unverified |
| Total fee tax | Tax documented conceptually | Dashboard/report | settlement ID | settlement | Provider evidence if report | Aggregate only established |
| CGST | Unverified | None established | — | — | No | Do not derive |
| SGST | Unverified | None established | — | — | No | Do not derive |
| IGST | Unverified | None established | — | — | No | Do not derive |
| Adjustments | Unverified for standard Payments | Report/API not established | — | — | No | Manual review |
| Refund linkage | Refund documented; settlement linkage unverified | Dashboard/payment | payment ID | payment | Partial | Needs report contract |
| Chargeback linkage | Dispute documented; settlement linkage unverified | Dashboard | payment/dispute | payment | Partial | Needs provider evidence |
| TDS/withholding | Unverified | None established | — | — | No | Separate authority |
| Destination bank | KYC/Dashboard concept | Dashboard | merchant account | account | Partial | Automatic mapping unverified |
| UTR | Documented for RazorpayX payout | RazorpayX webhook | payout ID | payout | Yes for RazorpayX | Merchant Payments unverified |
| Tax invoice ID | Unverified | None established | — | — | No | Separate tax-document discovery |
| Provider GSTIN | Unverified in settlement contract | Account/document context | — | — | No | Needs provider evidence |
| Merchant GSTIN | Account context only | Dashboard/configuration | merchant | account | Partial | Not settlement payload |
| Place of supply | Unverified | None established | — | — | No | Cannot infer |
| Evidence timestamp | Dashboard/webhook concepts | Dashboard/webhook | event/settlement | event | Partial | Exact settlement API fields unverified |

## MINIMUM ACCOUNTING-READY CONTRACT:

### Automatically obtainable or potentially obtainable

- provider/merchant settlement identity;
- settlement status and settlement date;
- settlement/report gross, fee, tax aggregate, and net if present in the selected report/API;
- transaction/payment and settlement IDs from a supported reconciliation report;
- source payload/report hash and acquisition timestamp.

### Requires separate provider document or confirmed report schema

- CGST/SGST/IGST components;
- taxable fee base, provider GSTIN, tax invoice identity, and place-of-supply evidence;
- typed adjustment, refund, chargeback, reserve, or withholding semantics;
- final fee-tax correction lifecycle.

### Requires administrator mapping

- provider settlement account to EazInvoice tenant BankAccount;
- provider merchant/account identity to business;
- any report column or provider account that cannot be resolved deterministically.

### Not established

- standard merchant Payments settlement REST endpoint;
- standard merchant settlement webhook payload;
- standard merchant UTR field/API;
- standard merchant machine-readable GST invoice contract;
- standard merchant TDS/withholding contract.

## PROVIDER FEE ACCOUNT DECISION:

Recommend a dedicated governed `provider_fee_expense` role in the shared chart, with an implementation-time code selected through the accounting-chart authority. Do not assign a new numeric code in this discovery report. It must be an expense/debit, P&L-classified, tenant-bootstrapped, runtime/PostgreSQL-symmetric system account.

## GST ACCOUNTING TIMING:

**MODEL B — settlement and provider tax-invoice evidence remain separate.** Settlement may eventually post fee/net/clearing only when those fields are authoritative. Input GST should be recognized only when explicit provider tax-invoice or equivalent component evidence is available. The exact journal timing remains subject to the confirmed provider document contract.

## DESTINATION POLICY:

**MANUAL MAPPING REQUIRED, with bank-only posting policy.** Provider electronic settlement should map to an explicit tenant bank account. Cash and guessed destination mapping are not authorized. Automatic mapping can be added only after provider account/destination evidence is confirmed.

## SECURITY:

The browser cannot provide settlement evidence, tax classification, or accounting readiness. Provider credentials remain server-side and versioned. Report imports/API responses require tenant and merchant lineage, provenance hashing, secret redaction, immutable evidence, and manual review for conflicts.

## TESTS:

Executed without production changes:

- provider/accounting/payment/recovery/credential/Banking/reporting focused suite: **126 total, 125 passed, 1 skipped, 0 failed**;
- `npm run lint`: **PASS**;
- `npm run build`: **PASS**;
- `npm run db:verify-state`: **PASS**;
- `npm run db:verify-reports`: **PASS**;
- `git diff --check`: **PASS**.

No live Razorpay API call was made.

## LIVE RAZORPAY:

**NOT RUN.** No provider credentials or live mutation were used. Official public documentation was used for provider facts; unsupported fields remain explicitly unverified.

## LIVE POSTGRESQL:

Migration 025 remains unverified because `psql.exe` is unavailable. This gate did not run or mutate PostgreSQL migrations.

## BLOCKERS:

No blocker prevents a narrow provider-settlement adapter foundation. A full accounting-evidence implementation must not assume an undocumented standard settlement API, tax invoice API, UTR field, or typed adjustment schema. Provider account/product access and the exact settlement report/API contract must be confirmed during the adapter package.

## SELECTED NEXT PACKAGE:

**B — PAY-SETTLE-EVIDENCE-01A Provider Settlement Adapter Foundation.**

The package should first implement read-only/provider-evidence acquisition and provenance for the confirmed surface—most likely settlement report/API ingestion plus Payment-to-settlement linkage—while keeping unsupported tax/adjustment/destination fields in `manual_review`. It must not post journals, move 1110, mutate bank balances, or implement Banking reconciliation.

## FILES CHANGED:

Only this report was created:

- `docs/eazinvoice-remediation-blueprint/114-phase-3c54-razorpay-settlement-provider-contract-discovery-gate.md`

Report 113 and all production files remain unchanged.

## STAGING / COMMIT / PUSH:

Nothing was staged, committed, or pushed.

## REPORT:

This report distinguishes repository-confirmed facts, official Razorpay-documented facts, inference, and unverified provider capabilities. Official references used include the [Payments Dashboard/webhook documentation](https://razorpay.com/docs/payments/payments/dashboard/), [Route settlement transfer API](https://razorpay.com/docs/api/payments/route/fetch-transfers-for-a-settlement/), [RazorpayX payout API](https://razorpay.com/docs/api/x/payouts/fetch-all/), and the official [settlement/report overview](https://razorpay.com/blog/how-to-use-razorpay-dashboard/).

## FINAL VERDICT:

**B — READY FOR NARROW PROVIDER SETTLEMENT ADAPTER FOUNDATION FIRST.**

