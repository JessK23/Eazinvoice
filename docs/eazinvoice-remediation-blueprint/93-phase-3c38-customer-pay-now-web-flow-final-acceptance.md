# PHASE 3C.38 FINAL ACCEPTANCE — PAY-REQ-05 / PAY-REQ-02E Customer Pay Now Web Flow

## PHASE

Independent read-only final acceptance of Phase 3.38. No production or test corrections were made during this gate.

## BASELINE

Branch is `main`. `HEAD` and `origin/main` both equal `788b98442ced46d07948d59b6ba956bf47dea426`. The index is empty. Phase 3.38 remains unstaged and uncommitted. Pre-existing Android and unrelated workspace artifacts remain outside scope.

## DIFF BOUNDARY

The candidate-specific files are exactly:

1. `apps/api/src/client.js` — Phase 3.38 public API adapters.
2. `apps/web/pay-now.html` — new public customer page.
3. `apps/web/pay-now.js` — new customer checkout orchestration.
4. `apps/web/pay-now.css` — new page styling.
5. `tests/web/pay-now.test.js` — Phase 3.38 source-level tests.
6. `docs/eazinvoice-remediation-blueprint/92-phase-3c38-pay-req-05-customer-pay-now-web-flow-completion-report.md` — implementation report.

`android/app/build.gradle`, temporary directories/files, historical reports, plugin archives, and other untracked artifacts are pre-existing/unrelated. No unrelated change leaked into the candidate boundary.

## WEB ROUTE

The new public surface is `/apps/web/pay-now.html?token=<opaque-public-token>`. It does not accept an internal PaymentRequest ID, Invoice ID, request key, provider Order ID, or authenticated session as its authority. Static navigation is public and direct refresh is safe.

## PUBLIC LOOKUP

The page calls `GET /public/payment-requests/:token` through the new API-client adapter. The server validates token shape and lookup identity, returns only the public projection, and returns a neutral 404/unavailable result for unknown tokens. The browser does not recreate lifecycle, amount, currency, Credit Note, reservation, or receivable rules.

## CUSTOMER PROJECTION

The page renders only business display name, invoice display reference/description, amount, currency, lifecycle, expiry, payment eligibility, and a block reason. Internal IDs, request keys, workspace/customer IDs, provider Payment IDs, accounting IDs, journal IDs, allocation IDs, metadata, and credentials are not rendered or retained in the public projection.

## PAGE STATE MATRIX

Source inspection verifies loading, active/payable, preparation, checkout-open, verification-pending, completed, expired, cancelled, stale/non-collectible, invalid/unknown, provider-preparation failure, and provider-script failure states. Unknown lifecycle values fail closed through the backend projection and the page does not make them payable. Polling has a bounded eight-attempt lifetime; completed, expired, and cancelled states terminate immediately, while stale/non-payable projections remain disabled and terminate at the bounded polling limit.

## PAY NOW ACTION

The click path is:

`customer click → POST /public/payment-requests/:token → server provider-intent preparation/order creation → returned public checkout data → Razorpay Checkout`.

The browser sends no amount, currency, invoice, customer, business, workspace, or provider-lineage authority. It uses only the server-returned provider intent and public key. Duplicate preparation is guarded in the page, while server idempotency remains authoritative.

## RAZORPAY CHECKOUT

The server creates the Razorpay Order with the PaymentRequest lineage and business credentials. The browser loads the Razorpay script only when Pay Now is requested and prevents duplicate script insertion. It receives only the public key, provider Order ID, amount, currency, mode, and creation display data. Script-load failure is caught without creating financial state. No merchant secret is bundled or exposed.

## BROWSER CALLBACK AUTHORITY

The Razorpay handler ignores callback credentials and identifiers as financial authority. It changes the UI to a neutral “verification is pending” state and starts public projection polling. It does not call completion, Payment, Allocation, Invoice, Customer Advance, journal, or settlement methods. The source-level test explicitly asserts that those financial methods are absent from the new browser path.

## COMPLETION HANDOFF

The real server path is present and independently verified:

`Razorpay webhook → resolve PaymentRequest provider evidence → select business webhook secret → verify raw webhook signature → require payment ID/order ID/amount/currency/status=captured → completeVerifiedProviderPaymentAtomic → canonical Payment → receipt-first Customer Advance accounting → bounded Allocation → Invoice/A/R effect → PaymentRequest completion`.

The provider-intent tests include a passing Razorpay webhook completion test. Therefore the Web page is not relying on an absent completion mechanism; the browser waits for the existing server-authoritative webhook path.

## POLLING / PENDING

Polling uses only the public GET projection, mutates no financial state, and is bounded to eight attempts at 2.5-second intervals. Completed, expired, and cancelled responses stop polling. Temporary lookup failure leaves the neutral pending state rather than falsely reporting failure or success. A repeated callback clears the existing timer before starting a new bounded poll. This is a static page rather than an unmountable component, so component-unmount cleanup is not applicable.

## SUCCESS AUTHORITY

Final success is displayed only after a subsequent public GET reports `completed`. A manually invoked callback, forged callback data, provider Order ID alone, provider Payment ID alone, browser-local state, or altered client response cannot independently create financial truth. The backend PAY-ATOMIC and explicit captured-status checks remain the authority.

## STALE / CREDIT NOTE

The committed backend projection and tests verify that a Credit Note reducing a ₹10,000 invoice to ₹8,000 makes a ₹10,000 PaymentRequest non-payable and rejects public preparation. The page disables/hides Pay Now and does not create a new Order or reissue. If the reduction occurs after an Order exists, a late capture remains handled by PAY-ATOMIC, which preserves genuine captured money and allocates only current capacity.

## PARTIAL PAYMENT

Existing PAY-ATOMIC tests verify ₹4,000 against ₹10,000 consumes the original request and leaves the Invoice balance. The Web layer does not calculate the ₹6,000 remainder, reopen the request, or auto-create a new request.

## OVERPAYMENT

Existing PAY-ATOMIC tests verify genuine captured money is preserved, current A/R allocation is bounded, and excess remains Customer Advance. The browser does not cap, discard, or rewrite captured money.

## LATE PAYMENT

Existing provider/PAY-ATOMIC tests verify late captures preserve captured money and do not reopen the historical PaymentRequest. The Web layer performs no late-capture decision.

## SECOND GENUINE PAYMENT

Existing PAY-ATOMIC and provider-identity tests verify distinct genuine provider Payments remain distinct. The browser does not deduplicate financial events locally.

## IDEMPOTENCY / REPLAY

The page prevents rapid duplicate preparation while a request is in flight. Provider intent recovery, external provider identity, webhook replay, Payment, Allocation, and completion idempotency are server-owned and covered by the focused authority tests. Multi-tab safety therefore depends on the existing backend authority rather than the UI lock.

## SECURITY

New display values are rendered through `textContent`; status and error messages are also text-only DOM nodes. The new path contains no unsafe HTML insertion, secret material, internal authority, or client-side financial calculation. Provider Order ID is exposed only as the checkout-required public provider reference; internal lineage is not returned by the page adapter.

## TOKEN / SECRET HANDLING

The opaque token is read only from the page query string and passed to the two intended public endpoints. It is not logged or copied into analytics by the new code. Business merchant secrets, platform secrets, webhook secrets, and credentials remain server-side. The browser receives only the public Razorpay key.

## RESPONSIVENESS

The new CSS provides centered desktop/tablet layout, stacked mobile summary fields, responsive padding, readable long values, and an operable full-width-compatible button. No obvious overflow or clipping defect was found.

## ACCESSIBILITY

Pay Now and Refresh are native buttons. Disabled state is represented with `disabled` and hidden state. Loading/status and error messages use live semantic regions, and the page has a heading and labeled payment summary. No material keyboard-operability blocker was found.

## WEB TEST QUALITY

The three Web tests are source-level tests, not browser DOM/E2E tests. Their coverage is:

| Invariant | Classification |
| --- | --- |
| Valid token/public authority | Structurally verified; partially executable |
| Invalid/malformed token | Structurally verified; missing direct browser test |
| Completed/expired/cancelled/stale states | Structurally verified; backend executable coverage present |
| Checkout preparation | Structurally verified; backend executable coverage present |
| Server amount/currency authority | Structurally verified and provider tests executable |
| Browser amount/lineage tampering | Structurally verified; no browser runtime test |
| Callback cannot establish success | Structurally verified and tested by source assertion |
| Pending/authoritative success | Structurally verified; webhook/PAY-ATOMIC executable coverage present |
| Double-click/replay | UI guard structurally verified; backend replay executable coverage present |
| Razorpay script failure | Structurally verified; no browser runtime test |
| Secret/internal-ID non-exposure | Structurally verified and public projection executable coverage present |

The count is not sufficient for full browser-behavior coverage, but the missing DOM/E2E cases do not leave a material financial-authority path unverified because the server handoff and PAY-ATOMIC chain are independently executable-tested and the browser source contains no completion authority. This is accepted as a coverage limitation, not a release blocker.

## API CHANGES

Only `apps/api/src/client.js` changed on the API side, adding adapters for already committed public GET/POST routes. No backend route, persistence, accounting, PaymentRequest, provider, or PAY-ATOMIC authority was changed.

## CALLER / MUTATION SWEEP

The new Web caller set consists of `getPublicPaymentRequest` and `preparePublicPaymentRequest`. The browser contains no completion callers. Existing server consumers were traced through public preparation, provider-intent binding, webhook evidence resolution, and `completeVerifiedProviderPaymentAtomic`; no alternate Phase 3.38 financial completion path was introduced.

## REGRESSIONS

The full top-level serial suite completed with 441 tests: 439 passed, 1 skipped, and 1 known environment failure in `tests/postgres-document-registry.test.js` caused by DNS resolution of `db.example.com`. The new nested Web tests were not part of that top-level glob and passed separately. No new regression was found.

## REPORT 92 AUDIT

Report 92 is **PARTIAL but materially accurate**. Its implementation, route, server-only completion, projection, responsive, lint/build, and regression claims are supported. Its “focused tests” claim is accurate as reported but should not be read as full browser/E2E coverage. Its statement that no implementation blocker was found is confirmed. Its PostgreSQL schema limitation is accurate; `npm run db:verify-reports` separately passed during this gate.

## SCOPE LEAKAGE

No QR/UPI, notifications, SMS, WhatsApp, email delivery, settlement, Banking reconciliation, gateway fee/GST, Android/Mobile, tier redesign, automatic remaining-balance reissue, Accounting redesign, Payment redesign, or PAY-ATOMIC redesign was found in the candidate.

## LIVE RAZORPAY

Live Razorpay checkout was not run because live credentials/provider access are unavailable. The server-side webhook and PAY-ATOMIC handoff are covered by deterministic tests.

## LIVE POSTGRESQL

Live PostgreSQL concurrency was not run. This candidate does not change PostgreSQL or financial mutation logic.

## ENVIRONMENTAL LIMITATIONS

The known `db.example.com` DNS failure remains in the broad suite. `psql.exe` is unavailable for schema verification. These limitations do not affect the source and deterministic authority results recorded above.

## BLOCKERS

No material implementation blocker remains. Browser E2E coverage is a documented limitation, not a financial-authority defect. The working tree remains uncommitted by instruction.

## ACCEPTANCE CHECKLIST

- [x] Baseline, branch, remote, and empty index verified.
- [x] Exact candidate boundary independently classified.
- [x] Public opaque-token route and safe projection verified.
- [x] Browser amount/currency/lineage override blocked by server authority.
- [x] Browser callback cannot establish financial success.
- [x] Server webhook → PAY-ATOMIC completion path verified.
- [x] Stale Credit Note and post-Order behavior preserved.
- [x] Partial, overpayment, late, and second-payment behavior preserved.
- [x] No secret/internal-authority leakage found.
- [x] Scope leakage absent.
- [x] Focused authority tests, lint, build, report verification, and diff checks passed.
- [x] Broad regression result recorded with environmental failure accurately classified.

## APPROVED COMMIT FILES

1. `apps/api/src/client.js`
2. `apps/web/pay-now.html`
3. `apps/web/pay-now.js`
4. `apps/web/pay-now.css`
5. `tests/web/pay-now.test.js`
6. `docs/eazinvoice-remediation-blueprint/92-phase-3c38-pay-req-05-customer-pay-now-web-flow-completion-report.md`

This acceptance report is evidence and is not included in the implementation commit boundary.

## RECOMMENDED COMMIT MESSAGE

`feat(payments): add customer pay now web flow`

## STAGING / COMMIT / PUSH

NONE PERFORMED.

## FINAL VERDICT

**PHASE 3C.38 FINAL ACCEPTANCE — READY TO COMMIT**
