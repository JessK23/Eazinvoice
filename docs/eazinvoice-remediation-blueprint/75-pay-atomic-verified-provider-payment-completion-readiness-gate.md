# Phase 3C.26 / PAY-ATOMIC-01 — Verified Provider Payment Completion Readiness Gate

## Verdict

`PAY-ATOMIC-01 remains blocked.` The existing authoritative PostgreSQL mutation boundary is capable of hosting the locally controlled financial transition, but the current standalone PaymentRequest completion route is weaker than the required financial completion contract.

The smallest prerequisite is a surgical PaymentRequest completion-authority hardening package before PAY-ATOMIC-01 implementation. It must make completion require authoritative canonical Payment/provider identity and successful receipt-first accounting, with Allocation/Invoice references where applicable. It must not implement the full provider-payment atomic chain yet.

## Baseline and scope

Verified baseline:

```text
branch: main
HEAD: 0a77726a2b814accd0ac28e760af98c4c68f7eec
origin/main: 0a77726a2b814accd0ac28e760af98c4c68f7eec
staged files: none
```

Only this new readiness report was created. Android changes and existing untracked artifacts remain untouched.

## Authority map

- `Payment` is the canonical financial receipt authority.
- `PaymentAllocation` is the canonical application authority.
- Invoice payment state is derived from direct Payments plus active receipt-first allocations.
- Account `2110` Customer Advances is the interim receipt-first liability.
- `postCustomerReceiptUnapplied` posts `Dr 1110 / Cr 2110`.
- `postCustomerPaymentAllocation` posts `Dr 2110 / Cr 1100`.
- PaymentRequest is the collection-intent/lifecycle authority and is permanently Invoice/business/workspace-bound.
- Razorpay provider intent is stored on PaymentRequest; webhook evidence currently resolves lineage but does not perform PAY-ATOMIC financial completion.
- PostgreSQL authoritative mutation uses an advisory transaction lock, state-document `FOR UPDATE`, authoritative reload, CAS/versioned save, and commit/rollback.

## Provider evidence findings

The webhook verifies the raw-body signature and selects business credentials after resolving PaymentRequest lineage. Evidence resolution validates provider Order, receipt, PaymentRequest, Invoice, business, workspace, amount, and currency lineage. The current webhook intentionally stops after identification for PaymentRequest-owned evidence.

The future operation must additionally require server/provider evidence for:

- provider `captured` status only;
- provider Payment ID;
- provider Order ID;
- PaymentRequest/Invoice/business/workspace lineage;
- amount and currency;
- business credential/signature validity.

Browser success callbacks, client amounts, client Invoice IDs, notes alone, and non-captured statuses cannot create financial effects.

## Critical blocker: PaymentRequest completion contract

`completePaymentRequestLocal` currently requires only `verifiedPaymentEvidence === true` and a non-empty provider reference before setting `status = "completed"`. It does not require:

- canonical Payment ID;
- canonical provider Payment identity;
- successful receipt FinancialEvent/journal;
- Allocation ID or current allocation state;
- Invoice effect;
- captured amount/currency consistency.

Existing tests intentionally prove this weak manual completion path. Therefore a caller can complete a PaymentRequest without authoritative financial recognition. PAY-ATOMIC-01 must not build on that route unchanged.

The existing legacy Razorpay webhook path also calls `recordGatewayPayment` for non-PaymentRequest evidence. That legacy path remains direct Invoice-payment accounting and must stay isolated from the new PaymentRequest atomic operation; the new operation must not use it as its receipt authority.

## Required future atomic design

After the completion guard is hardened, PAY-ATOMIC-01 can compose this inside one `mutateState` callback:

1. Verify external Razorpay evidence outside the financial transaction.
2. Enter the PostgreSQL authoritative mutation boundary.
3. Reload and lock authoritative state.
4. Revalidate PaymentRequest/provider Order/Invoice/business/workspace lineage.
5. Retrieve-or-create Payment by business + provider + providerPaymentId.
6. Post or replay full receipt-first Customer Advance accounting.
7. Recalculate current Payment capacity and Invoice outstanding balance.
8. Allocate `min(current Payment availability, current Invoice outstanding)` where valid.
9. Post or replay allocation accounting.
10. Complete PaymentRequest only through the hardened completion contract.
11. Save one state document and commit; otherwise roll back all local effects.

The external provider call and signature verification must remain outside the database transaction.

## Lifecycle decisions for PAY-ATOMIC-01

- Exact capture: consume the PaymentRequest once, allocate the full amount, and complete the Invoice.
- Partial capture: consume the collection request once, allocate only the captured amount, leave the Invoice partially unpaid, and defer a new remaining-balance PaymentRequest to a later package.
- Overpayment: consume the request once, allocate only current Invoice outstanding, preserve the remainder as Customer Advance.
- Second genuine Payment: create a distinct canonical Payment, do not reopen the request or over-allocate the Invoice, and leave excess customer-owned.
- Late/cancelled/expired evidence: recognize verified captured money, do not reopen initiation, allocate only if current authority permits, otherwise leave unapplied/manual-review.
- Refunds/reversals: use existing authorities after completion; do not redesign settlement or reopen collection lifecycle in PAY-ATOMIC-01.

## Failure, idempotency, and concurrency matrix

| Situation | Required outcome |
|---|---|
| Invalid signature | Reject |
| Unknown/mismatched Order or PaymentRequest | Reject/manual review |
| Missing Payment ID | Reject |
| Non-captured status | Reject/defer; no financial effect |
| Wrong amount/currency/customer/business/workspace | Reject |
| Same Payment ID, repeated event | Replay existing Payment/effects |
| Same Payment ID, different event | Replay financial identity; retain event audit separately if added |
| Same Payment ID, changed payload | Reject |
| Distinct Payment ID after request completion | Recognize unapplied; do not reopen request |
| Already-paid Invoice | Receipt-first Payment; no Allocation; unapplied remainder |
| Receipt posting failure | Roll back Payment and receipt authority |
| Allocation failure | Roll back Allocation and receipt composition |
| Completion failure | Roll back all locally controlled effects |
| Final persistence failure | No apparent success; authoritative rollback/reload |
| Two workers, same Payment ID | PostgreSQL serialization plus identity replay |
| Two distinct Payments | Each recognized; Invoice capacity serialized |

Provider event receipts are non-blocking for financial uniqueness because PAY-IDEM identity is Payment-ID based. They remain recommended for delivery audit, event replay observability, refund/dispute lifecycle, and security investigation.

### Idempotency matrix

- Same webhook twice: replay by canonical provider Payment identity.
- Different event IDs with the same provider Payment ID: replay financial identity; optionally retain delivery audit separately.
- Browser callback plus webhook: browser callback is non-authoritative; webhook/provider evidence owns recognition.
- Provider retry after local rollback: retrieve-or-create one Payment and replay/create missing effects.
- Same Payment processed by two workers: serialize under the authoritative mutation lock; one creates, the other replays.
- Same Payment with conflicting idempotency/provider payload: reject.
- Payment exists but Allocation is absent: retrieve Payment, verify receipt authority, create only missing valid Allocation.
- Payment and Allocation exist but request is incomplete: replay financial state, complete only after hardened contract validation.
- Completed request with repeated evidence: idempotent replay, no duplicate effects.
- Two distinct provider Payment IDs: recognize both; allocate only current capacity and preserve excess unapplied.
- Late genuine Payment: recognize without reopening request initiation.
- Overpayment/partial payment: consume the collection request once according to the selected lifecycle and preserve outstanding/unapplied amounts correctly.

### Concurrency matrix

- Two webhook workers for one Payment ID: serialized by the PostgreSQL advisory transaction lock and locked state document.
- Webhook plus manual Payment: transaction-time identity and Invoice/Payment capacity checks decide the result.
- Webhook plus customer-advance allocation: reload and serialize Payment availability and Invoice outstanding state.
- Webhook plus Invoice Payment: serialize current Invoice state; never trust the original request amount alone.
- Webhook plus cancellation: lifecycle and provider evidence are evaluated in one authoritative state view; genuine captured money is not discarded.
- Webhook plus refund/reversal: existing capacity and accounting authorities must run inside the same mutation boundary when included in PAY-ATOMIC.
- Two distinct provider Payments: both may be recognized, but Invoice capacity is serialized and excess remains unapplied.

### Completion contract required before implementation

The hardened completion operation must require authoritative local references to the canonical Payment and successful receipt authority, plus provider Payment identity and Order/PaymentRequest lineage. Allocation and current Invoice effect must be validated where applicable. `verifiedPaymentEvidence` and a free-form provider reference alone are insufficient.

## Caller and consumer sweep

The repository contains these relevant paths:

- PaymentRequest evidence resolution: lineage-only.
- PaymentRequest completion: currently weak standalone flag/reference path — blocker.
- PaymentRequest-owned webhook: currently identification-only — correct boundary for now.
- Legacy webhook fallback: `recordGatewayPayment` → direct Invoice Payment — must remain isolated.
- Canonical customer receipt: `recordCustomerReceipt`.
- Allocation: `createPaymentAllocation`.
- Reversal/refund: existing receipt-first authorities.
- Reporting: captured Payments and journals are consumed; no new atomic completion consumer exists.

No existing caller currently provides the required complete Payment → Allocation → Invoice → PaymentRequest atomic chain.

## Implementation boundary after prerequisite

First prerequisite package:

`PAY-REQ-02C-GUARD — PaymentRequest Financial Completion Authority Hardening`

Expected narrow files should be limited to the PaymentRequest Store/API path, focused tests, and a completion report. It must close the standalone bypass without implementing provider completion.

Then PAY-ATOMIC-01 may include only the Store atomic primitive, verified evidence contract, webhook integration, focused tests, and completion report.

Forbidden scope remains: public Pay Now, anonymous checkout, QR/UPI, remaining-balance link generation, settlement, fees/taxes, Banking reconciliation, tiers, Mobile/Android, Eazy, Expense, Quotation, and subscription redesign.

## Verification

- Relevant serial suite: **247/247 passed**.
- `npm run lint`: passed.
- `npm run build`: passed.
- `npm run db:verify-reports`: passed against local PostgreSQL.
- `git diff --check`: passed.
- Live Razorpay execution: **UNVERIFIED — ENVIRONMENTAL**.
- Live multi-process PostgreSQL execution: **UNVERIFIED — ENVIRONMENTAL**.

## Final readiness decision

The financial foundations are sufficient for the design of an atomic completion primitive, but the repository is not ready to implement PAY-ATOMIC-01 directly because PaymentRequest completion can currently occur without canonical financial recognition.

No production files were modified. No files were staged, committed, or pushed.
