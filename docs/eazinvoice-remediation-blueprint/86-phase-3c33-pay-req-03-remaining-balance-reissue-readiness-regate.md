# PHASE 3C.33 — PAY-REQ-03 REMAINING-BALANCE PAYMENTREQUEST REISSUE READINESS RE-GATE

## PHASE:

Phase 3C.33 — PAY-REQ-03 remaining-balance PaymentRequest reissue readiness re-gate. This was a read-only, adversarial inspection. PAY-REQ-03A was not implemented.

## BASELINE:

- Branch: `main`
- `HEAD`: `cf9aef02b3d4180d2a3c4d29a39663c6972dbfd6`
- `origin/main`: `cf9aef02b3d4180d2a3c4d29a39663c6972dbfd6`
- No staged changes at the start or end of the gate.
- Existing Android and unrelated/untracked workspace artifacts were left untouched.

## HISTORICAL BLOCKER:

The Phase 3.30 blocker was that PaymentRequest, allocation, PAY-ATOMIC, and legacy collection capacity could rely on raw `Invoice.balanceAmount` while posted Credit Notes reduced true A/R. The committed 3C.32/3C.32A package now makes the credit-adjusted receivable authority canonical and leaves `Invoice.balanceAmount` as a compatibility projection.

## CANONICAL OUTSTANDING AUTHORITY:

`apps/api/src/store.js` derives invoice capacity through the canonical document-outstanding authority, exposed through `documentOutstandingMinor("INVOICE", invoice)`, rather than treating `Invoice.balanceAmount` as an independent authority. The accepted consumers include PaymentRequest creation, Payment Allocation, PAY-ATOMIC, legacy direct Invoice Payment, Invoice payment links, and the legacy Razorpay collection path. Posted Credit Notes therefore reduce capacity; payment/allocation and reversal/refund state are handled by the existing payment authorities and lifecycle rules.

The boundaries are distinct:

- Canonical receivable authority: credit-adjusted, current collectible Invoice capacity.
- `Invoice.balanceAmount`: compatibility/display projection, not collection capacity authority.
- Accounting/reporting A/R: governed journal/reporting authority, not a second PaymentRequest reservation counter.
- PaymentRequest amount/reservation: orchestration state bounded by canonical capacity; creating one has no financial effect.

This is sufficient for PAY-REQ-03A to derive a new request amount without introducing another financial authority.

## ORIGINAL BLOCKER REPRODUCTION:

The current tests and source path reproduce the corrected cases: a ₹10,000 Invoice with a posted ₹1,000 Credit Note has ₹9,000 capacity, and PaymentRequest creation uses that value; a request above the ₹8,000 capacity after a ₹2,000 Credit Note is rejected. The authority is consumed inside the authoritative `createPaymentRequest` mutation, not merely displayed through `Invoice.balanceAmount`.

## PAYMENTREQUEST AUTHORITY:

`createPaymentRequestLocal` validates Invoice existence/lifecycle, business and workspace ownership, positive amount, currency, request-key idempotency, canonical outstanding, and active reservations before persisting. It uses the existing PostgreSQL mutation/CAS boundary when configured. Status is derived for expiry, while completed/cancelled history is retained rather than reopened. PAY-REQ-03A can add explicit reissue as a new record using the same authority.

## ACTIVE REQUEST UNIQUENESS:

Current behavior permits multiple active requests when their aggregate reservations fit within the Invoice capacity. That is safe as a capacity ceiling but is not the preferred reissue invariant. PAY-REQ-03A should enforce one active collection PaymentRequest per `businessId + invoiceId` under the authoritative transaction boundary. Same-key compatible retries should replay; a different key while a compatible active request exists should deterministically replay that request or reject. Expired/cancelled requests may be replaced; completed requests may be replaced only when current canonical outstanding is positive; zero outstanding rejects reissue.

This is an implementation requirement for PAY-REQ-03A, not a prerequisite requiring another package.

## REQUEST-KEY IDEMPOTENCY:

Existing idempotency is scoped by business and request key. Material compatibility includes Invoice, requested amount, currency, and expiry. Identical retries replay the existing request; changed intent with the same key is rejected. Different keys can currently create distinct active requests subject to aggregate reservation, so Invoice-level active uniqueness must become the outer invariant rather than competing with request-key idempotency. Provider intent remains attached to the immutable PaymentRequest and is not recreated on replay.

## PROVIDER ORDER AUTHORITY:

Each new PaymentRequest has its own receipt and provider-intent lineage. The server first persists authoritative `creating` state, then calls Razorpay outside the PostgreSQL mutation, and finally binds the returned Order through an authoritative mutation after validating Order ID, amount, currency, receipt, and lineage. A provider Order cannot be rebound to another PaymentRequest. Provider lineage includes PaymentRequest, Invoice, business, workspace, amount, currency, and receipt.

This is the correct composition boundary: no external Razorpay call inside a financial PostgreSQL transaction; no Payment, Allocation, or Accounting effect merely from creating a request or provider Order.

## PARTIAL PAYMENT:

For ₹10,000 Invoice → ₹4,000 captured Payment, PAY-ATOMIC preserves the canonical Payment, allocates ₹4,000, leaves no Customer Advance, leaves canonical outstanding ₹6,000, and completes Request A immutably. PAY-REQ-03A can explicitly create Request B for ₹6,000 with no financial mutation.

## CREDIT NOTE + PARTIAL PAYMENT:

For ₹10,000 Invoice − ₹2,000 posted Credit Note = ₹8,000, followed by a ₹3,000 allocation, current canonical outstanding is ₹5,000. A reissue must derive ₹5,000, not ₹7,000, ₹8,000, or ₹10,000. The existing canonical outstanding authority supplies this value.

## CREDIT NOTE AFTER REQUEST CREATION:

A Request A created for ₹10,000 remains historical evidence if a later ₹2,000 Credit Note reduces current capacity to ₹8,000; its amount is not resized or reinterpreted. A genuine stale ₹10,000 capture is preserved by PAY-ATOMIC, with at most ₹8,000 allocated and ₹2,000 retained as Customer Advance. The request does not redefine A/R.

## CREDIT NOTE AFTER PARTIAL PAYMENT:

After ₹4,000 payment against ₹10,000, a later ₹2,000 Credit Note reduces canonical outstanding from ₹6,000 to ₹4,000. Reissue must use ₹4,000. Reservation and allocation paths use the canonical authority rather than the compatibility projection.

## EXACT PAYMENT:

When canonical outstanding reaches zero, no replacement PaymentRequest is allowed. The completed request remains immutable and no replacement Invoice is created.

## OVERPAYMENT:

For ₹10,000 Invoice and ₹12,000 genuine captured money, PAY-ATOMIC allocates ₹10,000 and preserves ₹2,000 as Customer Advance. Customer Advance is not negative Invoice outstanding, so no remaining-balance request is created.

## ZERO-ALLOCATION CAPTURE:

If current capacity is zero before a genuine capture, PAY-ATOMIC preserves the captured Payment and unapplied Customer Advance with zero allocation. The historical request does not reopen the Invoice, and a later reissue remains governed only by current canonical outstanding.

## EXPIRED REQUEST:

Expiry is derived from `expiresAt`; an expired request remains historical and cannot create a new provider intent. Explicit reissue may create a new request for current positive canonical outstanding and a new provider Order, without financial effects from creation.

## CANCELLED REQUEST:

Cancellation is terminal and cannot be mutated back to active. Existing cancellation rules also prevent cancellation after provider intent initiation. A new request is allowed only when current canonical outstanding remains positive.

## COMPLETED REQUEST:

Completion is immutable and cannot be rebound, resized, or reopened. A completed partial request may be followed by a new request for current outstanding; a fully paid or overpaid Invoice rejects reissue. Historical requested amount is never used as remaining balance.

## LATE CAPTURE:

A genuine capture for an expired historical request must not be discarded. PAY-IDEM and PAY-ATOMIC preserve it, cap allocation at current canonical capacity, and retain any excess as Customer Advance. A newer request does not cause duplicate financial recognition.

## SECOND GENUINE PAYMENT:

Distinct captured provider Payments remain distinct even if the original PaymentRequest is completed. The request completion lineage remains immutable; the second Payment is preserved and allocated only against current capacity. PAY-REQ-03A must not collapse distinct provider payments into a request-level replay.

## INVOICE LIFECYCLE:

Current creation guards reject non-collectible Invoice states, including deleted and cancelled/void lifecycle conditions enforced by `assertInvoiceCanReceivePayment` and the payment-state authority, as well as non-positive canonical outstanding. PAY-REQ-03A must reuse these guards and must not invent new lifecycle statuses.

## BUSINESS / WORKSPACE / CUSTOMER ISOLATION:

PaymentRequest creation requires Invoice/business agreement and preserves Invoice workspace ownership. Provider evidence and PAY-ATOMIC additionally enforce business, workspace, Invoice, and customer receipt lineage. Reissue must derive only from the same Invoice in the same business/workspace/customer context; cross-tenant reservation or capacity use is rejected.

## CURRENCY:

PaymentRequest currency must equal the Invoice currency. Provider Order currency and amount are bound to the PaymentRequest. No FX conversion belongs in PAY-REQ-03A; incompatible Credit Notes must not silently affect another currency's capacity.

## ACCOUNTING:

PaymentRequest creation/reissue is financially inert: it creates no Payment, Allocation, FinancialEvent, Journal, JournalLine, Customer Advance, A/R, Revenue, Banking, settlement, or refund entry. Those effects begin only with verified captured provider evidence through PAY-ATOMIC.

## CONCURRENCY:

The existing authoritative PostgreSQL mutation boundary provides authoritative reload/CAS and the established transaction/advisory-lock pattern used by financial mutations. PAY-REQ-03A must perform active-request uniqueness and capacity validation in that same boundary, with a deterministic Invoice/business lock key; it must not use a process-local mutex. Live multi-process PostgreSQL execution remains unverified in this environment, but no structural prerequisite is identified.

## PROVIDER EXTERNAL-SIDE-EFFECT RACE:

The provider call cannot roll back with PostgreSQL, but the current provider-intent design safely treats that boundary as recoverable. It persists `creating` before the call, uses a deterministic per-request receipt, never blind-retries an uncertain result, transitions uncertainty to `recovery_required`, lists provider Orders by receipt, binds exactly one validated match, and fails closed on zero or multiple matches. A persistence failure after Razorpay success therefore requires recovery rather than issuing a second Order. Duplicate API calls replay a created intent or enter the same recovery path. This is structurally sufficient for PAY-REQ-03A; the new request must receive a new receipt/Order and must not reuse Request A's provider intent. Live Razorpay behavior is not verified here.

## CALLER / BYPASS SWEEP:

- Canonical PaymentRequest creation and HTTP POST: SAFE; already uses canonical capacity and tenant/currency guards.
- PaymentRequest provider-intent creation/recovery: SAFE/LEGACY BUT COMPATIBLE; uses persisted intent state and receipt recovery.
- PAY-ATOMIC, Payment Allocation, legacy Invoice Payment, Invoice payment link, and legacy Razorpay collection: SAFE; accepted 3C.32/3C.32A closure uses canonical outstanding.
- Completed-request mutation/rebinding: SAFE; completion is terminal and provider/payment lineage is guarded.
- Multiple-active-request behavior: NEEDS PAY-REQ-03A CHANGE; add one-active-per-Invoice invariant.
- Notification, Pay Now UI, QR/UPI, settlement, Banking, and mobile callers: OUT OF SCOPE; none should be introduced by PAY-REQ-03A.

No material raw `Invoice.balanceAmount` capacity bypass was found in the accepted baseline.

## REQUIRED FUTURE TEST MATRIX:

PAY-REQ-03A must cover: exact remaining-balance reissue; partial payment; Credit Note-adjusted reissue; partial payment plus Credit Note; Credit Note after request creation; exact paid and overpaid rejection; zero-allocation late capture; expired/cancelled reissue; completed partial/full reissue; duplicate key replay; different key with active request; provider Order uniqueness/mismatch; business/workspace/customer/currency rejection; void/cancelled Invoice rejection; stale capture; second genuine Payment; concurrent reissue; orphan/retry recovery; and proof of no financial effects from request creation.

## TESTS:

- Focused serial regression: 239 passed, 0 failed (PaymentRequest, provider intent/identity, PAY-ATOMIC, allocation, Customer Advance, Invoice/Credit Note capacity, accounting and API coverage).
- Persistence/authority/reporting serial regression: 13 passed, 0 failed.
- `npm run lint`: passed.
- `npm run build`: passed.
- `npm run db:verify-reports`: passed; normalized report totals matched.
- `git diff --check`: passed with the pre-existing Android LF/CRLF warning only.

## LIVE RAZORPAY:

UNVERIFIED — ENVIRONMENTAL. No live provider credentials or live network execution was used. Structural provider-intent recovery and duplicate-order protections were verified from repository code and tests.

## LIVE POSTGRESQL:

UNVERIFIED — ENVIRONMENTAL. The authoritative transaction design and serial tests were inspected, but a multi-process live PostgreSQL race was not executed.

## ENVIRONMENTAL LIMITATIONS:

The worktree contains pre-existing Android modifications and many unrelated/untracked artifacts. They were not cleaned, reset, staged, modified, or included. Live Razorpay and live multi-process PostgreSQL were unavailable.

## BLOCKERS:

No prerequisite package is required before PAY-REQ-03A. PAY-REQ-03A itself must implement one active collection PaymentRequest per business + Invoice within the authoritative PostgreSQL mutation boundary, while preserving existing request-key idempotency and provider-intent recovery.

## SELECTED NEXT PACKAGE:

PAY-REQ-03A — Remaining-Balance PaymentRequest Reissue Authority. Scope: explicit new-request creation for current canonical outstanding, immutable historical requests, one-active-request invariant, new provider-intent lineage, and no financial effects from reissue. Exclude Pay Now UI, QR/UPI, notifications, settlement, Banking, gateway fees/GST, and mobile work.

## FILES CHANGED:

Exactly one file created by this gate:

`docs/eazinvoice-remediation-blueprint/86-phase-3c33-pay-req-03-remaining-balance-reissue-readiness-regate.md`

No production or test files were changed. Reports 80–85 were not modified.

## STAGING / COMMIT / PUSH:

NONE.

## REPORT:

Report 86 is the sole artifact created by this read-only gate. It records the corrected A/R authority, the remaining one-active-request design requirement, and the provider external-side-effect recovery decision.

## FINAL VERDICT:

PHASE 3C.33 — READY FOR PAY-REQ-03A IMPLEMENTATION

The original Credit Note/outstanding blocker is closed. The remaining active-request uniqueness rule is bounded implementation scope for PAY-REQ-03A, not a separate prerequisite.

STAGING / COMMIT / PUSH: NONE
