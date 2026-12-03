# EazInvoice — Phase 3C.13 Payment Request / Pay Now / QR / Tier Architecture Gate

## 1. Baseline

Read-only inspection was performed on `main` at `290616ced03a888ad2150ec744778b6ffa690d67`, with `origin/main` synchronized. Nothing was staged and no production code, tests, or unrelated working-tree artifacts were changed. The pre-existing `android/app/build.gradle` modification remains unrelated.

## 2. Existing payment architecture

EazInvoice has one Payment entity and existing customer Invoice and Vendor Bill payment paths. Manual Invoice payment is currently:

`Invoice page/dashboard → Record Payment → POST /invoices/:id/payments → api.recordInvoicePayment → Store Payment + Invoice balance/status + Accounting posting → later Banking match`.

Vendor Bill payment follows the corresponding Purchases path and posts through the existing accounting authority. Payment reversals and refunds are separate authoritative records. Payment Allocation is now a separate application layer and does not replace historical direct Payment-to-document lineage.

The existing invoice collection paths are not yet a first-class Payment Request architecture:

- `/billing/razorpay/order` creates a Razorpay order and a `billingOrders` record. Invoice orders later call `recordInvoicePayment` directly after signature verification.
- `/invoices/:id/payment-link` stores a payment-link object on the Invoice and, when no URL is supplied, creates a placeholder `https://rzp.io/i/...` URL. It does not create a PaymentRequest entity, provider order, lifecycle, expiry, or allocation record.
- The Razorpay order route calls `api.createBillingOrder(...)` without awaiting it before returning the order response. This is an existing AUTH-01 caller hardening defect for the current collection path, not a Payment Allocation contradiction.

## 3. Existing Payment Allocation architecture

Payment Allocation is persisted, tenant/business scoped, idempotent, direction-safe, over-allocation protected, reversible, and transactionally protected in PostgreSQL. A future provider-confirmed Payment can call `createPaymentAllocation` with the originating Invoice as the deterministic target. The current direct Payment lineage remains compatible: legacy bound Payments remain bound, while a future Payment Request should create a confirmed Payment and then an allocation in the same authoritative workflow.

The future flow must not update Invoice balances directly from a browser or PaymentRequest record. Payment and Payment Allocation remain the authorities; Invoice status/balance remains derived through existing document authority.

## 4. Existing Banking architecture

Banking owns bank accounts, statement import, candidate generation, exact Match, and Unmatch. It links bank evidence to existing Payment/accounting sources and does not create Payment authority from an ambiguous statement. Current exact matching is appropriate for direct one-to-one evidence but is not a gateway settlement model.

`Payment ↔ Invoice` established by an invoice-bound provider payment is distinct from `Bank Statement Line ↔ Payment`. A gateway may batch multiple payments and deduct fees/tax, so one invoice Payment cannot automatically imply one equal bank deposit.

## 5. Razorpay inventory and merchant readiness

Subscription Razorpay usage and merchant Invoice collection share platform configuration, signature verification, billing-order persistence, webhook handling, and idempotent provider identifiers, but they are different business flows. Merchant Invoice collection already has order creation, payment verification, webhook capture, provider order/payment IDs, and direct Payment creation.

It does not yet have PaymentRequest ownership, a durable request lifecycle, provider settlement records, business-specific merchant credential resolution, or settlement-aware Banking reconciliation. The current configuration path reads platform `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`; business settings currently expose readiness fields but do not establish a separate merchant credential authority.

**Razorpay merchant readiness: EXTEND, with prerequisites.** Reuse signature and provider-adapter concepts, but extend behind PaymentRequest and a clear credential/tenant boundary. Do not reuse subscription `billingOrders` as the long-term PaymentRequest authority. The existing unawaited `createBillingOrder` caller must be corrected before relying on that path for further collection work.

## 6. Payment Request decision

EazInvoice needs a first-class persisted `PaymentRequest` entity. It is a collection intent, not a financial transaction. Creating, expiring, or cancelling it must not post Accounting. A verified provider capture should create or retrieve exactly one Payment, then create or retrieve exactly one Payment Allocation to the permanently bound Invoice. PaymentRequest status is authoritative for collection intent; Payment is authoritative for confirmed money movement; Payment Allocation is authoritative for document application; Accounting remains authoritative for journals; Banking remains authoritative for statement evidence and settlement reconciliation.

Minimum domain fields are: `id`, `businessId`, `workspaceOwnerUserId`, `documentType`, `documentId`, `amount`, `currency`, `method/provider`, lifecycle status, opaque public token/hash, idempotency key, provider order/reference fields, expiry, consumed/paid timestamps, and audit timestamps. Customer ID and display metadata are useful but secondary. Raw secrets must not be stored.

## 7. Payment Request lifecycle

Recommended minimum lifecycle:

| State | Entry | Allowed action | Financial effect | Terminal |
|---|---|---|---|---|
| DRAFT | request prepared | activate/cancel | none | no |
| ACTIVE | authoritative request activated | initiate/pay/expire/cancel | none | no |
| PROCESSING | provider initiation recorded | await callback/retry lookup | none | no |
| SUCCEEDED | verified capture and Payment/Allocation completed | view only | Payment and Allocation | yes |
| EXPIRED | expiry reached before success | create replacement | none | yes |
| CANCELLED | Invoice/request cancelled | create replacement if allowed | none | yes |
| FAILED | provider/local failure recorded | retry or create replacement | none | policy-dependent |

`PARTIALLY_PAID` should not initially become an independent money authority. If partial payments are later allowed, it should be a derived/request-policy state based on confirmed Payment Allocation and remaining payable amount, with an explicit rule for whether the request remains active.

## 8. Invoice-bound payment model

Every Invoice-specific request is permanently bound to one Invoice, business, currency, and permitted amount. The public URL contains an unguessable opaque token and never trusts browser-supplied Invoice ID, amount, currency, or business ID. Full successful capture makes the request terminal/consumed. A partial capture requires provider verification and an explicit partial-payment policy; it must not silently reopen a full-amount request.

An opened-but-unpaid request remains ACTIVE until expiry or cancellation. Delayed webhooks are resolved by provider lookup/idempotent event handling. Duplicate callbacks return the existing Payment/Allocation result. Invoice cancellation or material balance reduction invalidates or constrains the request. A refund/reversal changes Payment state and does not resurrect a consumed request automatically.

## 9. Static QR

Static business QR and generic bank instructions are collection channels, not deterministic Invoice identity. Amount, date, payer name, or visual similarity alone cannot auto-allocate or auto-reconcile. They should produce bank evidence and a candidate Payment/Invoice match requiring explicit confirmation unless an exact business-controlled reference is supplied and verified.

## 10. Dynamic UPI / QR

Dynamic Invoice-specific UPI/QR can auto-allocate only if the provider or bank returns a verifiable transaction/reference whose server-side metadata is bound to the PaymentRequest and Invoice. Required evidence includes provider transaction ID or UTR, request token/order/reference, amount/currency, merchant identity, and verified provider status. Amount plus payer name is insufficient. UTR/reference verification belongs in the server-side payment/provider boundary, not Banking UI or the browser.

## 11. Bank transfer

For direct transfer, Banking receives the bank statement evidence. A bank statement may create a pending/unbound Payment or link an existing Payment, but Banking must not become the Payment authority. Exact UTR/reference evidence may produce a deterministic or high-confidence link; ambiguous amount/date evidence remains suggested/manual. The final Payment and Payment Allocation must be created or confirmed through Payment authority, with Banking storing the reconciliation relationship.

## 12. Payment → Allocation behavior

The safe provider-success sequence is:

`verified provider event → PaymentRequest idempotency check → create/retrieve Payment → create/retrieve Payment Allocation to bound Invoice → existing Invoice balance/status authority → Accounting posting → request consumed`.

The Payment Allocation transaction must remain the concurrency boundary. No browser calculation, direct Invoice balance mutation, duplicate journal, or second reconciliation action is permitted.

## 13. Idempotency model

The provider event ID and provider payment ID must be unique within the merchant/business/provider scope. PaymentRequest ID and a deterministic allocation idempotency key should be recorded with the operation. Webhook #1 creates one Payment and one intended Allocation; webhook #2/#3 return the same result or a safe duplicate response. No duplicate journal, balance reduction, or reconciliation record is permitted.

## 14. Accounting effects

| Stage | Accounting post? | Authority |
|---|---:|---|
| PaymentRequest created | NO | PaymentRequest |
| Payment initiated | NO | provider/request state |
| Provider authorized only | NO | provider/request state |
| Provider captured and Payment persisted | YES, through existing Payment posting | Accounting/Payment authority |
| Payment Allocation created | NO additional journal | Allocation + existing Accounting linkage |
| Gateway settlement received | NO invoice-payment journal | future settlement authority |
| Bank statement reconciled | NO duplicate payment journal | Banking |

## 15. Gateway settlement requirements

Accounting-grade gateway reconciliation requires a future `GatewaySettlement`, `SettlementItem`, fee, tax, refund, and chargeback model. It must represent gross Payment amounts, provider fees/tax, net settlement, payout/batch identifiers, and the bank transaction. It is required before claiming automatic one-to-one Razorpay-to-bank reconciliation. It is not required before invoice-bound PaymentRequest allocation.

## 16. Auto-reconciliation confidence

| Evidence | Confidence | Automatic action |
|---|---|---|
| exact provider settlement item/payment ID | DETERMINISTIC | auto-reconcile when settlement model exists |
| exact UTR/reference tied to request | DETERMINISTIC | auto-reconcile/link |
| exact invoice reference plus amount/currency | HIGH | auto-allocate if server-verified; reconcile per policy |
| amount + date + direction | SUGGESTED | suggest only |
| amount only | AMBIGUOUS | never auto-match |
| payer-name similarity | AMBIGUOUS | never auto-match |

Invoice PaymentRequest success can auto-allocate the Invoice. It cannot by itself auto-reconcile a later aggregated gateway deposit.

## 17. Customer-facing Invoice flow

The Invoice/Sales surface owns initiation. The action is `Create/Activate PaymentRequest`, followed by a stable EazInvoice payment URL or provider initiation. The customer-facing endpoint resolves the active request server-side. Provider success returns a verified result, not a browser assertion. Terminal results are: request consumed with Payment and Allocation, request expired/cancelled, or safe failure requiring retry/replacement.

No visual UI or public payment page is implemented in this gate.

## 18. PDF and document behavior

Generated PDFs are immutable snapshots and should not embed an expiring provider URL. A stable EazInvoice payment URL with an opaque token is safer; it resolves the current active request and can display expired/cancelled state or a replacement request. Static bank details may remain in PDF. Invoice-specific QR should resolve the stable URL, not encode mutable provider credentials or an unverified amount.

## 19. Security

Required controls are opaque unguessable tokens, expiry, tenant/business/document binding, server-derived amount/currency, provider signature verification, event replay/idempotency protection, no open redirects, limited PII, and strict cancellation/paid checks. Browser-supplied amount, Invoice ID, business ID, and provider-success flags are never authoritative.

## 20. Tier recommendation

Existing tiers are Free, Standard, Pro, and Business. Current entitlements already place `manualPayments` on Free and `razorpayCollections` on Standard and above. Do not move that existing entitlement in this architecture gate.

| Capability | Current entitlement | Recommendation |
|---|---|---|
| manual Payment recording | Free | CORE/Free |
| manual bank reconciliation | existing Banking | CORE/Free where available |
| bank details/static QR | not a new entitlement yet | Free/Standard presentation feature |
| Invoice-specific PaymentRequest persistence | not present | shared backend foundation |
| existing Razorpay collection | Standard+ | preserve Standard+ |
| mature Pay Now/dynamic UPI | not present | Pro candidate after provider verification |
| automatic Allocation | backend safety foundation exists | expose only through verified PaymentRequest flow |
| settlement-aware auto-reconciliation | not present | Business candidate after settlement model |

This is a capability recommendation, not a pricing or entitlement change.

## 21. Failure and recovery model

| Failure | Authority | Recovery |
|---|---|---|
| PaymentRequest persistence fails | AUTH-01/PaymentRequest | no public success; retry safely |
| provider order creation fails | provider adapter | request remains ACTIVE/FAILED; retry idempotently |
| provider succeeds, local persistence fails | AUTH-01 + provider event | return failure/retry; provider lookup later; no duplicate Payment |
| Payment creation fails | Payment authority | transaction fails; replay event |
| Allocation fails | PAY-BASE transaction | no successful completion; retry same allocation key |
| duplicate webhook | provider/payment idempotency | return existing result |
| Invoice already paid/cancelled | Invoice authority | reject/consume safely; no new allocation |
| request expires | PaymentRequest | terminal expiry; replacement request only |
| refund/reversal | Payment authority | existing reversal/refund flow; request stays terminal |
| delayed gateway settlement | future settlement authority | keep Payment allocated; Banking pending |
| unmatched bank transaction | Banking | suggested/manual reconciliation; no amount-only allocation |
| later reconciliation reversal | Banking | unmatch without inventing or reversing Payment unless separate financial event exists |

## 22. Ownership map

| Area | Canonical owner |
|---|---|
| collection initiation | Sales/Invoice |
| collection intent | PaymentRequest |
| confirmed money movement | Payment |
| document application | Payment Allocation |
| journals | Accounting |
| bank statements and Match/Unmatch | Banking |
| gateway payout/fees | future GatewaySettlement |
| reports | Reports as consumer |

Mobile and Eazy should consume the stabilized Web/API contract later. Expense and Vendor Bill can reuse Payment/Allocation for outbound liabilities; PO/WO remain non-liabilities until a formal payable document exists. Quotation remains outside this architecture.

## 23. Required matrices

### Current Payment Capability Matrix

| Capability | Backend | Web | Mobile | Authority | Status |
|---|---|---|---|---|---|
| manual Invoice Payment | yes | yes | yes | Payment/Accounting | active |
| Vendor Bill Payment | yes | yes | API-backed | Payment/Accounting | active |
| Payment Allocation | yes | limited operational API | no dedicated UI | Payment Allocation | committed |
| Razorpay subscription | yes | yes | API path | Billing/Subscription | active |
| Razorpay Invoice capture | yes | yes | no dedicated flow | Payment/Invoice | active but legacy-shaped |
| PaymentRequest | no | no | no | none | missing |
| dynamic UPI/QR | no | no | no | none | missing |
| gateway settlement | no | no | no | none | missing |

### Payment Method Identity Matrix

| Method | Identity strength | Provider verification | Auto-allocate | Auto-reconcile | Manual confirmation |
|---|---|---|---|---|---|
| manual payment | user-entered | no | no | no | yes |
| static QR | weak | usually no | no | no | yes |
| generic bank transfer | variable | bank statement/UTR | only exact verified reference | often suggest | often |
| invoice Razorpay request | strong after verified event | signature/provider lookup | yes | not until settlement | no for allocation |
| dynamic UPI request | strong if provider-bound | provider/UTR | yes if verified | settlement-dependent | no for allocation |

### Payment → Allocation Matrix

| Source | Payment creation | Allocation | Document effect |
|---|---|---|---|
| manual Invoice payment | Payment API | legacy direct lineage; future migration policy | existing Invoice authority |
| manual Vendor Bill payment | Payment API | legacy direct lineage | existing Vendor Bill authority |
| verified Invoice PaymentRequest | provider callback/payment authority | deterministic bound Invoice | Invoice balance/status updates through authority |
| generic bank receipt | Payment/Banking workflow | suggested or confirmed target | only after authoritative confirmation |

### Settlement Matrix

| Method | Gross | Fee | Tax | Net settlement | Bank model |
|---|---:|---:|---:|---:|---|
| direct bank transfer | bank amount | external/zero | external | statement amount | direct evidence |
| direct UPI | provider amount | provider-dependent | provider-dependent | payout-dependent | UTR/settlement evidence |
| Razorpay batch | sum of Payments | gateway fee | gateway tax | payout net | future Settlement/SettlementItem required |

### Tier Matrix

| Capability | Current | Recommended | Reason |
|---|---|---|---|
| manual payment | Free | Free | already core |
| existing Razorpay collection | Standard+ | preserve | existing entitlement |
| PaymentRequest foundation | none | shared backend | authority, not pricing |
| dynamic UPI/advanced Pay Now | none | Pro candidate | higher automation/provider work |
| settlement auto-reconciliation | none | Business candidate | batch/fee/team complexity |

## 24. Decision questions

1. First-class PaymentRequest? **YES.**
2. Permanently bind Invoice-specific requests? **YES.**
3. Full-payment request terminal? **YES.**
4. Partial requests reusable? **Only under an explicit policy; not by default.**
5. Static QR auto-allocate without extra evidence? **NO.**
6. Static QR primarily manual reconciliation? **YES.**
7. Dynamic UPI/QR auto-allocate? **YES, only with verified request-bound identity.**
8. Reuse current Razorpay infrastructure? **EXTEND, not reuse unchanged.**
9. Merchant-specific credentials/onboarding? **Required before treating gateway collection as multi-business production-ready.**
10. Provider confirmation creates Payment automatically? **YES, server-side and idempotently.**
11. Then create Allocation automatically? **YES, to the permanently bound Invoice.**
12. PaymentRequest alter Accounting? **NO.**
13. Banking create Payment? **Not as a competing authority.**
14. When does Banking only link an existing Payment? **When Payment already exists or provider/bank evidence identifies it.**
15. When can reconciliation be automatic? **Exact verified settlement/payment or UTR/reference evidence only.**
16. Gateway settlements required for accounting-grade Razorpay bank reconciliation? **YES.**
17. Advanced automation tier-gated? **Likely YES, after preserving existing Standard Razorpay entitlement.**
18. Free/Starter? **Manual Payments, bank details/static QR, manual reconciliation.**
19. Pro? **Candidate for invoice-bound Pay Now/dynamic UPI and automatic allocation after provider verification.**
20. Business? **Candidate for settlement-aware reconciliation, fees/tax, batch controls, and team/API operations.**

## 25. Dependency graph

`AUTH-01F billing-order caller hardening → PAY-REQ-01 PaymentRequest persistence/lifecycle → PAY-REQ-02 Invoice-bound API/stable URL → PAY-REQ-03 provider adapter/merchant collection → PAY-REQ-04 dynamic UPI if verified → PAY-SETTLE-01 settlement model → BANK-AUTO-01 evidence-based reconciliation`.

## 26. Candidate package comparison

| Package | Dependency fit | Decision |
|---|---|---|
| PAY-REQ-01 | correct domain foundation, but current Razorpay order persistence caller needs hardening first | next after AUTH-01F |
| PAY-REQ-02 | depends on PaymentRequest entity/lifecycle | later |
| PAY-REQ-03 | depends on request model and credential boundary | later |
| PAY-REQ-04 | depends on provider verification design | later |
| PAY-SETTLE-01 | depends on real collection/provider identifiers | later |
| BANK-AUTO-01 | must wait for settlement/evidence model | later |

## 27. Selected next package

**AUTH-01F — Razorpay Billing-Order Persistence Caller Hardening**

This is the smallest dependency-correct package found by repository evidence. The existing `/billing/razorpay/order` route creates an external order, calls `api.createBillingOrder(...)`, and returns success without awaiting authoritative billing-order persistence. That must be corrected before the existing provider path is extended for PaymentRequest. This package must remain surgical and must not add PaymentRequest, QR, settlement, or tier changes.

After AUTH-01F is accepted, the next architecture implementation package is **PAY-REQ-01 — PaymentRequest persistence + lifecycle**, with no provider integration or UI in that package.

## 28. Exact allowed future implementation boundary

The selected AUTH-01F package may change only the Razorpay order caller, focused failure-propagation tests, and a narrowly scoped completion report. It must not change Store/PAY-BASE, Payment, Allocation, Accounting, Banking, tiers, Mobile, Eazy, Android, Expense, or Quotation.

## 29. Runtime verification requirements

AUTH-01F must prove billing-order persistence rejection prevents apparent order success, while successful order creation remains idempotent. PAY-REQ-01 must later prove lifecycle transitions, permanent Invoice binding, tenant isolation, opaque-token security, expiry/cancellation, idempotency, and no Accounting/Payment side effects.

## 30. Environmental limitations and Git state

The relevant serial test run passed 210/210. Lint, mobile parity 8/8, and `git diff --check` passed. Live provider, live PostgreSQL, and external settlement behavior were not exercised. No production code, tests, or report files were modified by this gate; the new Report 55 is the only intended artifact for this architecture gate and remains unstaged.

## Final verdict

**PHASE 3.13 PAYMENT REQUEST / PAY NOW ARCHITECTURE GATE — ONE PACKAGE SELECTED**
