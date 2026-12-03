# EazInvoice — Phase 3C.37 Post-Public PaymentRequest Next-Package Selection Gate

## PHASE

Phase 3C.37 — read-only architecture and next-package selection gate after committed PAY-REQ-04 / PAY-REQ-02D.

## BASELINE

- Branch: `main`
- `HEAD`: `788b98442ced46d07948d59b6ba956bf47dea426`
- `origin/main`: `788b98442ced46d07948d59b6ba956bf47dea426`
- Nothing staged.

The committed Phase 3.36 boundary was independently confirmed as exactly five files. The pre-existing Android modification and unrelated/untracked workspace artifacts remain untouched.

## DISCOVERY

The repository confirms the intended chain:

`Invoice → canonical outstanding → PaymentRequest → explicit remaining-balance reissue → opaque public token → customer-safe lookup → checkout preparation → provider intent/Order → verified provider evidence → PAY-ATOMIC → canonical Payment → Customer Advance → Allocation → A/R/Invoice effect`.

The backend public authority is now complete. No additional Payment, Allocation, accounting, settlement, Banking, QR, UPI, notification, or security prerequisite was discovered that must precede customer Web presentation.

## PUBLIC TOKEN AUTHORITY

New PaymentRequests generate `eaz_payreq_` followed by 32 cryptographically random bytes encoded with base64url. The token is persisted on the request, is not sequential or derived from internal IDs, and is distinct for each reissued request. Completed, expired, and cancelled requests retain their historical token and resolve only to their own terminal projection.

Lookup compares the supplied token only to persisted public-token authority. Internal PaymentRequest IDs, Invoice IDs, provider IDs, request keys, malformed values, and mutated values do not substitute for it.

## PUBLIC PROJECTION

The public projection exposes only: public-reference suffix, effective status, historical request amount, currency, expiry, payment eligibility/block reason, business display name, safe Invoice number/description, and provider name.

It does not expose internal PaymentRequest/Invoice/business/workspace/customer IDs, request keys, provider Payment IDs, merchant account identity, secrets, accounting IDs, FinancialEvents, journals, allocations, Customer Advance data, staff information, KYC data, or unrelated records.

## CHECKOUT PREPARATION

Public preparation resolves by opaque token, reloads authoritative request and Invoice state inside the Store mutation boundary, checks strict lifecycle, currency and lineage, recomputes credit-adjusted outstanding, and rejects stale or zero capacity before returning/creating provider intent. It creates no Payment, Allocation, journal, Customer Advance, A/R effect, or Invoice payment effect.

Completed, expired, cancelled, and malformed requests are not reopened or automatically reissued.

## PROVIDER INTENT

Public preparation reuses the existing provider-intent authority and business merchant credential resolver. Caller input cannot select amount, currency, business, workspace, customer, Invoice, provider, Order, or credential context. Existing deterministic receipt, provider lineage, recovery-required, orphan, and no-blind-retry behavior remains the authority.

Provider network creation remains outside the authoritative financial mutation. A retry after an uncertain outcome follows recovery rather than creating a second Order.

## CUSTOMER COMPLETION BOUNDARY

No browser return, success flag, provider Order ID, provider Payment ID, client amount, client currency, or unsigned payload completes a request or creates financial state. The only completion route remains verified provider evidence through the Razorpay webhook and PAY-ATOMIC.

## STALE / LATE / CREDIT-NOTE MATRIX

| Situation | Public checkout | Captured money | Request/reissue behavior |
|---|---|---|---|
| ₹10,000 request, no change | Allowed if credentials/intent path is ready | PAY-ATOMIC on verified capture | Existing request |
| ₹10,000 request, ₹2,000 Credit Note before Order | Blocked; current ₹8,000 is below historical request amount | None created by checkout | Explicit reissue required |
| ₹10,000 Order exists, then ₹2,000 Credit Note | Historical lookup only; preparation blocked | A later genuine capture is preserved by PAY-ATOMIC | No silent resize/reissue |
| Order exists, then ₹4,000 other payment | Blocked when current capacity is below ₹10,000 | Genuine later capture preserved; excess becomes Customer Advance | Explicit reissue if capacity permits |
| Invoice fully paid before completion | Blocked; no automatic reissue | Genuine late capture preserved through PAY-ATOMIC | Historical request remains terminal/unchanged |
| Request expires after Order | Public initiation blocked | Verified late capture remains preserved | No automatic reissue |
| Request is cancelled after Order | Normal cancellation is already restricted after provider intent; if terminal, public initiation is blocked | Verified late capture remains preserved | Explicit merchant authority only |
| Customer pays stale Order late | Public route cannot initiate it; webhook/PAY-ATOMIC verifies evidence | Preserved and allocated up to current capacity | Request is not reopened/rebound |
| Second genuine captured Payment | Not a public re-initiation of old request | Preserved as distinct Payment | No rebinding of old request |
| Captured amount exceeds current capacity | Public checkout does not create it | Allocation is capped; remainder is Customer Advance | No discarded money |

## PAY NOW BACKEND READINESS

**Backend authority complete.** A future Web page can safely perform:

`opaque token → public lookup → checkout preparation → Razorpay Checkout → verified server completion → PAY-ATOMIC`.

The absence of a customer-facing Web page is a presentation gap, not an accounting or backend-authority defect.

## QR / UPI READINESS

QR/UPI is not the next package. The existing public PaymentRequest and PAY-ATOMIC authorities are sufficient foundations for a later dynamic request-bound QR/UPI package, but that package must add provider-specific intent/evidence, expiry, and QR rendering without making static QR or amount-only evidence authoritative.

## NOTIFICATION READINESS

Email, SMS, WhatsApp, resend, and delivery audit can be added later as a separate delivery authority. Delivery must consume a stable public link and cannot create or alter financial state.

## SETTLEMENT / BANKING BOUNDARY

Provider capture remains distinct from bank settlement. Gateway settlement, gross/net amounts, fees, GST on fees, payout batches, refunds/chargebacks, settlement mismatches, and Banking reconciliation remain future settlement-owned work. No accidental coupling was found in the current PaymentRequest/PAY-ATOMIC path.

## WEB UI READINESS

The backend is ready for the actual customer Pay Now Web flow. The minimum future surface is a public token-based page that loads the safe projection, displays payable/terminal states, invokes checkout preparation, launches the provider checkout using only returned safe data, and renders pending/success/failure states without claiming payment from browser input.

Merchant creation/reissue controls and delivery are separate concerns and should not be coupled into the customer page package unless the implementation proves an existing UI boundary requires them.

## SECURITY / ABUSE

Token enumeration and substitution fail closed; global API rate limiting applies before public route handling; amount/currency/tenant tampering is ignored as authority; and no credentials or internal financial IDs are exposed. Provider Order amplification remains bounded by persisted intent/recovery state.

Operational hardening such as monitoring, token rotation policy, and provider-specific abuse analytics may follow later, but no repository evidence makes them a prerequisite for the Web page package.

## PERSISTENCE / CONCURRENCY

Public checkout preparation uses the existing authoritative mutation/persistence boundary and avoids process-local financial locks. It revalidates current outstanding within the mutation before returning or creating intent state. Live multi-process PostgreSQL concurrency remains unverified environmental evidence, not a newly discovered architecture gap.

## CALLER SWEEP

The sweep found:

- one public lookup/preparation authority in `apps/api/src/store.js`/`server.js`;
- authenticated internal PaymentRequest management routes remain separate;
- Razorpay webhook completion calls PAY-ATOMIC;
- legacy Invoice payment and payment-link paths remain canonical-outstanding constrained compatibility paths;
- no new browser-trusted completion or alternate Payment/Allocation authority;
- no new raw `Invoice.balanceAmount` collection-capacity consumer in Phase 3.36.

Existing subscription billing and legacy Invoice collection remain separate compatibility domains and are not silently redirected into the public PaymentRequest path.

## TESTS

- Focused payment/public/authority regression: **86 passed, 0 failed**.
- `npm run lint`: passed.
- `npm run build`: passed.
- `npm run db:verify-reports`: passed.
- `git diff --check`: passed; only the pre-existing Android line-ending warning appeared.

The focused suite covers public projection, stale Credit Note capacity, terminal lifecycle, provider recovery, PaymentRequest, provider identity, PAY-ATOMIC, Allocation, Customer Advance, Credit Notes, legacy capacity, persistence, and reporting boundaries.

## ENVIRONMENTAL LIMITATIONS

No live Razorpay network execution or live multi-process PostgreSQL concurrency execution was performed. The known unrelated `db.example.com` document-registry environment failure remains outside this committed baseline and outside the selected UI package.

## BLOCKERS

No material backend blocker remains before the customer Web Pay Now flow. QR/UPI, notifications, settlement, Banking reconciliation, and gateway fee/GST accounting are intentionally later packages.

## SELECTED NEXT PACKAGE

**PAY-REQ-05 / PAY-REQ-02E — Customer Pay Now Web Flow**

## ALLOWED IMPLEMENTATION BOUNDARY

- Add the public customer payment page and its minimal Web client integration.
- Load the existing public PaymentRequest projection by opaque token.
- Render active, stale, expired, cancelled, completed, unavailable, processing, success, and failure states.
- Invoke the existing public checkout-preparation endpoint without sending authoritative financial values.
- Launch Razorpay Checkout using only the safe provider handoff returned by the backend.
- Treat browser return as UX state only and direct customers to server-verified completion status.
- Add focused Web tests for token loading, safe projection usage, stale/terminal states, tampering resistance, and no browser-created financial effect.

## FORBIDDEN SCOPE

- No QR/UPI.
- No email/SMS/WhatsApp/resend or delivery queues.
- No GatewaySettlement, provider fees/GST, payout, chargeback, or Banking reconciliation.
- No Payment, Allocation, Accounting, Customer Advance, PAY-ATOMIC, or PaymentRequest authority redesign.
- No legacy Invoice payment-link replacement or subscription billing changes.
- No Android, Mobile, Eazy, Expense, Quotation, or tier/pricing changes.
- No browser-controlled amount, currency, Invoice, business, customer, provider status, Payment, Allocation, or completion.

## FILES CHANGED

No files were changed by this gate.

## STAGING / COMMIT / PUSH

NONE.

## FINAL VERDICT

**READY FOR PAY-REQ-05 / PAY-REQ-02E — CUSTOMER PAY NOW WEB FLOW IMPLEMENTATION.**

The backend financial and public-access authorities are ready; the next smallest package is the customer-facing Web experience that consumes them.
