# EazInvoice — Phase 3C.35 Post-PAY-REQ-03A Architecture / Next-Package Selection Gate

## PHASE

Phase 3C.35 — read-only architecture and next-package selection gate after PAY-REQ-03A.

## BASELINE

Repository baseline verified:

- `HEAD`: `9383388d958fec9637c188d422a90437c5a5daed`
- `origin/main`: `9383388d958fec9637c188d422a90437c5a5daed`
- branch: `main`
- index: no staged changes

The pre-existing Android modification and unrelated/untracked workspace artifacts were not changed.

## DISCOVERY

PAY-REQ-03A is committed and closes the remaining-balance authority gap. The repository now has one canonical credit-adjusted Invoice outstanding calculation, explicit PaymentRequest reissue, one active collection authority per business and Invoice, immutable historical requests, distinct provider-intent lineage, and strict malformed-status handling.

The next unresolved capability is not another financial primitive. The committed PaymentRequest and provider-intent APIs are business-authenticated routes. There is no public/customer-safe lookup or checkout-handoff authority for one opaque PaymentRequest. The remaining legacy `/invoices/:id/payment-link` route is an authenticated business route and does not substitute for a public PaymentRequest surface.

## CURRENT PAYMENT ARCHITECTURE

The authorities are correctly separated:

| Concern | Current authority | Result |
|---|---|---|
| Collection intent and reservation | PaymentRequest | Implemented, Invoice-bound, reissuable |
| Confirmed provider money | Payment | Implemented, external identity/idempotent |
| Invoice application | Payment Allocation | Implemented, credit-adjusted capacity and Customer Advance support |
| Journals | Accounting | Receipt-first Customer Advance and allocation/reversal primitives implemented |
| Bank evidence | Banking | Existing reconciliation remains separate from provider capture |
| Provider payout/fees/tax | Gateway settlement | Still absent; correctly not inferred from invoice capture |

No new Payment, Allocation, Accounting, or settlement authority is required before exposing the committed collection intent safely.

## END-TO-END FLOW

The verified financial flow is:

`Invoice → PaymentRequest → business-authorized provider intent → verified provider capture/webhook → PAY-ATOMIC Payment + receipt journal + Allocation/Customer Advance → Invoice-derived outstanding → PaymentRequest completion → later Banking/settlement evidence`

The missing edge is the customer entry point before provider intent: an invoice recipient cannot safely resolve one PaymentRequest and initiate its bound checkout without business authentication.

## PAYMENTREQUEST

PaymentRequest persistence, lifecycle, reservation, reissue, expiry/cancellation, idempotency, tenant scope, provider lineage, and completion guard are present. Reissue creates a new request for current canonical outstanding capacity and does not create a new link automatically.

The current `getPaymentRequest` and provider-intent methods resolve workspace access through authenticated business users. `requestKey` is an idempotency key, not an appropriate public access credential. No opaque public token/hash projection was found.

## PAY NOW

No customer-facing Pay Now page or public checkout handoff is present. The Web dashboard exposes authenticated legacy collection initiation; it does not expose the new PaymentRequest lifecycle to an invoice recipient.

## PUBLIC PAYMENT AUTHORITY

This is the immediate gap. A safe public authority must resolve a non-enumerable opaque token to a single PaymentRequest and server-derived Invoice/business scope, return only safe display and checkout fields, and initiate or replay the already-bound provider intent without accepting browser-supplied amount, Invoice ID, business ID, currency, customer, or provider Order.

It must have no financial effect before verified provider evidence reaches the existing webhook/PAY-ATOMIC authority.

## QR / UPI

Not the next dependency. Dynamic QR/UPI may be added after public PaymentRequest access, using the same request-bound provider identity. Static QR or generic bank instructions cannot establish deterministic Invoice identity from amount or payer resemblance alone.

## SETTLEMENT / BANKING

Banking remains correctly separate. A captured provider Payment can be allocated to its bound Invoice, but it does not prove that a later gateway deposit is one bank transaction for one Invoice. GatewaySettlement, settlement items, fees/tax, payout batches, refunds/chargebacks, and evidence-based bank reconciliation remain future work.

## GATEWAY FEES / GST

No current blocker to public PaymentRequest access. Fees, GST on gateway fees, gross-vs-net settlement, and payout batching must remain outside this package and must not be manufactured from a provider capture or browser callback.

## NOTIFICATIONS

No notification delivery package is required for the next authority. Email/SMS/WhatsApp delivery must remain separate from PaymentRequest creation/reissue and public checkout initiation so a delivery failure cannot create or roll back financial state.

## LEGACY BYPASSES

The legacy Invoice payment-link and authenticated Razorpay collection paths remain provider-specific compatibility paths. The repository sweep found no evidence that they bypass the committed PAY-ATOMIC authority for the new PaymentRequest webhook flow. They must not be silently reused as the public PaymentRequest authority. Their eventual migration or retirement is a later compatibility package unless a new security bypass is discovered.

## CONCURRENCY

PaymentRequest creation/reissue and provider-intent binding use the existing authoritative mutation boundary, deterministic receipt/recovery, and no-blind-retry behavior. Live multi-process PostgreSQL and live Razorpay execution remain environmental verification items, not newly discovered architectural blockers.

The selected public authority must preserve those invariants: public lookup is read-only; provider initiation replays an existing bound intent or enters the existing recovery path; it must not create a second Order for an uncertain first attempt.

## TESTS

Executed read-only verification:

- Focused serial payment/accounting/API regression: **260 passed, 0 failed**.
- `npm run lint`: passed.
- `npm run build`: passed.
- `npm run db:verify-reports`: passed; PostgreSQL report totals matched normalized source tables.
- `git diff --check`: passed; the only message concerned the pre-existing Android LF/CRLF working-copy warning.

The regression includes PaymentRequest creation/reissue, malformed-status fail-closed behavior, provider intent/recovery, external identity, PAY-ATOMIC exact/partial/overpayment/second-payment cases, Customer Advance, Allocation, Credit Notes, legacy collection capacity, tenant isolation, and persistence failure handling.

## ARCHITECTURAL BLOCKERS

No blocker remains in Payment, Allocation, Customer Advance, credit-adjusted A/R, PAY-ATOMIC, PaymentRequest lifecycle/reissue, or provider-intent recovery for the next package.

The remaining blocker is exposure: the application has no public/customer-safe PaymentRequest projection and checkout-initiation authority. Building QR/UPI, settlement, or notifications before that would place those features on the wrong entry point.

## SELECTED NEXT PACKAGE

**PAY-REQ-04 / PAY-REQ-02D — Public PaymentRequest Customer-Safe Access and Pay Now Backend Authority**

## WHY THIS PACKAGE

It is the smallest unresolved dependency in the actual post-03A architecture. It turns the already-committed Invoice-bound PaymentRequest into a usable customer collection entry point without adding another financial system. It must precede Pay Now Web UI, dynamic QR/UPI, and notification delivery because those features need one stable, safe, request-bound authority.

## ALLOWED IMPLEMENTATION BOUNDARY

- Add a cryptographically opaque, non-enumerable public access reference or equivalent safe lookup mechanism for a PaymentRequest.
- Add a public read projection exposing only safe Invoice/customer-facing data, immutable amount/currency, effective status, expiry, and permitted checkout metadata.
- Add a public/customer-safe provider-intent initiation or handoff that uses the persisted request, business merchant credentials, existing deterministic receipt, and existing recovery path.
- Preserve business/workspace/Invoice/provider lineage and existing PaymentRequest/PAY-ATOMIC authorities.
- Return safe terminal responses for expired, cancelled, completed, missing, or malformed requests without leaking tenant existence.
- Add focused tests for token unguessability/non-enumeration, safe projection, amount/currency tampering, cross-tenant access, replay, expiry, cancellation, completed requests, uncertain provider outcomes, and persistence failure.

## FORBIDDEN SCOPE

- No Payment, Allocation, Invoice, Accounting, Customer Advance, or PAY-ATOMIC redesign.
- No QR/UPI implementation.
- No GatewaySettlement, provider fee/GST, payout, refund/chargeback settlement, or Banking auto-reconciliation.
- No email/SMS/WhatsApp delivery coupling.
- No mobile/Android/Eazy work, tier/pricing changes, or subscription credential changes.
- No browser authority for amount, currency, Invoice, business, customer, provider success, or provider Order.
- No silent reuse of the legacy `/invoices/:id/payment-link` route as the new public authority.

## PROPOSED FILE BOUNDARY

The future implementation should be limited to the smallest affected production/test files, expected to be:

1. `apps/api/src/store.js` — public token/projection authority only if persistence requires it.
2. `apps/api/src/index.js` — scoped API wrapper.
3. `apps/api/src/server.js` — public lookup and checkout-handoff routes.
4. `tests/payment-request-public.test.js` — focused public-authority tests.
5. A new completion report under `docs/eazinvoice-remediation-blueprint/`.

`apps/web` Pay Now UI is intentionally deferred to the subsequent exposure package unless the implementation proves that the existing application has a safe, already-established public page boundary that can be added without mixing authority and presentation.

## REQUIRED TESTS

The implementation acceptance must independently prove:

- opaque references are unguessable, non-enumerable, and do not expose internal IDs or secrets;
- public projection is minimal and server-derived;
- amount, currency, Invoice, business, customer, provider, and Order tampering fails closed;
- cross-business/workspace access and token collisions fail closed;
- active, expired, cancelled, completed, and malformed requests return correct safe states;
- provider intent uses the bound merchant credential domain and existing recovery/idempotency rules;
- a retry after uncertain provider outcome cannot create a second Order;
- no Payment, Allocation, Accounting, Banking, or Invoice mutation occurs before verified provider capture;
- all ordinary and public routes remain tenant-safe and the legacy collection paths remain behaviorally compatible.

## REPORT

Created this Report 89 only. No historical report was rewritten.

## STAGING / COMMIT / PUSH

NONE.

## FINAL VERDICT

**READY FOR PAY-REQ-04 / PAY-REQ-02D IMPLEMENTATION — PUBLIC PAYMENTREQUEST AUTHORITY IS THE NEXT DEPENDENCY.**

The financial chain is ready for its customer-safe entry point. Settlement, QR/UPI, notifications, and Web presentation remain subsequent packages.
