# PHASE 3C.16 — PAY-REQ-02 Invoice-Bound Pay Now / Razorpay Readiness Gate

## 1. Baseline

- Branch: `main`
- `HEAD`: `95b791e22007c6e86ce3cbdd2395588c907c2843`
- `origin/main`: `95b791e22007c6e86ce3cbdd2395588c907c2843`
- No staged files.
- Known unrelated state remains outside this gate, including `android/app/build.gradle`, existing reports, temporary files, and build artifacts.
- No production code or tests were changed.

## 2. Current PaymentRequest authority

PAY-REQ-01 is valid and remains provider-neutral. It adds the `paymentRequests` AUTH-01 collection with `preq_` IDs, business/workspace scope, one permanent `invoiceId`, document type `INVOICE`, frozen requested amount and currency, lifecycle timestamps, request key, optional provider lineage, and metadata.

The existing authority is reusable unchanged for the foundation: Invoice owns outstanding balance, Payment owns confirmed money movement, Payment Allocation owns Payment-to-document application, Accounting owns journals, and Banking owns statement evidence and reconciliation.

Existing routes are authenticated management routes only: list, get, create, and cancel. There is no public completion, provider, allocation, settlement, or Pay Now route.

## 3. Existing Razorpay capability

| Capability | Exists | Authority | Reusable | Gap |
|---|---:|---|---:|---|
| Subscription order creation | Yes | `/billing/razorpay/order` + billing order | Partly | Separate from merchant collection |
| Subscription signature verification | Yes | server HMAC verification | Partly | Existing flow is not PaymentRequest-aware |
| Subscription activation | Yes | Subscription authority | No direct reuse for Invoice collection | Must remain separate |
| Invoice order creation | Yes | `/billing/razorpay/order` + billing order | Extend only | Uses current Invoice balance, not PaymentRequest |
| Invoice signature verification | Yes | server HMAC verification | Primitive reusable | Amount/order/request binding must be added |
| Razorpay webhook verification | Yes | raw-body HMAC | Primitive reusable | Current webhook is legacy-shaped and not PaymentRequest-aware |
| Invoice Payment creation | Yes | `recordInvoicePayment` | Partly | Direct legacy Invoice linkage; no PAY-BASE allocation pipeline |
| Provider idempotency | Partial | billing order/payment IDs | Extend | Must cover Payment, Allocation, completion, and webhook replay atomically |
| Merchant collection credentials | Incomplete | process-wide environment config | No | Business-specific authority is not connected to collection paths |
| Gateway settlement | No | None | No | Future GatewaySettlement model required |

Subscription billing and merchant Invoice collection are technically co-located but are different financial domains and must not share activation logic or authority.

## 4. Merchant credential authority

The existing order, verification, and webhook paths use `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` from process-wide environment configuration. This is suitable for EazInvoice subscription billing, but it is not a safe multi-business merchant authority for Invoice collection.

Business Settings can store business/company-specific Razorpay settings and sanitizes secrets from responses, but the existing Invoice order/verification/webhook paths do not resolve or use those settings as their credential authority. Therefore the current state is incomplete, not tenant/business-safe for production Pay Now.

Required future authority must bind, server-side, to business/company:

- key ID;
- key secret;
- webhook secret;
- merchant/account identifier;
- active/revoked status;
- test/live mode;
- rotation and credential version.

Secrets must never reach browser, Mobile, Eazy, or public payment responses.

## 5. Pay Now target contract

The safe target is:

`PaymentRequest → business-bound provider intent → verified provider event → existing Payment → PAY-BASE allocation to the same Invoice → PaymentRequest completion`

The initial provider primitive should be a server-created Razorpay Order, not the legacy generic Invoice link. The order must be created from the active PaymentRequest’s frozen amount/currency and business credential authority. A stable opaque EazInvoice public URL should be the customer entry point; internal IDs alone must not authorize collection.

Provider intent identifiers should be stored on PaymentRequest or a narrowly related provider-intent record: provider, provider order ID, request ID, amount, currency, merchant/account identity, intent status, and creation/expiry timestamps. Browser responses may contain only the public Razorpay key ID, order identifier required by Checkout, immutable amount/currency, and opaque request context.

Provider order creation must be idempotent. If the provider succeeds and local persistence fails, the event must be recoverable by provider order ID and must not create a second order or Payment. If local persistence succeeds and the provider call fails, the request must remain retryable without creating financial effects. Refresh must retrieve or reuse the active intent. Expired/cancelled requests must not initiate a new intent.

## 6. Invoice-binding invariant

PaymentRequest binding is permanent. A provider order/payment tied to Request A can only produce a Payment and Allocation for Invoice A. No callback, webhook, retry, manual operation, or tenant context may substitute Invoice B.

The existing legacy `recordGatewayPayment` path can infer an Invoice from payment-link metadata and is not sufficient as the PAY-REQ-02 authority. It must not be used for the new Request flow without explicit request/order lineage and atomic allocation.

## 7. Provider verification model

Sufficient evidence requires server-side verification of the provider relationship and captured/successful state, including:

- valid Razorpay signature or authenticated webhook signature;
- provider payment ID and provider order ID;
- provider order ID bound to the PaymentRequest;
- exact business/merchant credential identity;
- amount and currency equality with the frozen Request/order;
- successful/captured provider state, using provider lookup where required.

Browser redirect, query string, frontend success callback, amount alone, payer name, screenshot, or static QR scan are insufficient. The current signature and raw webhook HMAC helpers are reusable primitives, but the new flow needs request/order/payment lineage validation and event replay handling.

## 8. Payment creation model

Use the existing Payment authority. Extend only as needed to preserve provider lineage: PaymentRequest ID, provider, provider order ID, provider payment ID, provider reference, and method. Do not create a gateway-specific financial store.

The current Payment model already supports gateway, gateway order ID, gateway payment ID, reference, currency, amount, status, and invoice linkage. The missing requirement is an atomic, request-aware completion path rather than a second Payment entity.

## 9. Payment Allocation model

After verified provider success, retrieve/create the existing Payment idempotently, then create/retrieve one PAY-BASE-02 allocation to the permanently bound Invoice. The allocation amount must equal the verified collected amount and must pass current Payment availability and Invoice outstanding checks under the PAY-BASE-03 PostgreSQL transaction boundary.

Payment creation, allocation, and PaymentRequest completion must be one authoritative transaction-scoped mutation or an equivalent durable saga with a single financial idempotency record. Sequential unrelated API calls are unsafe: Payment could persist while Allocation or completion fails.

## 10. Atomicity requirement

The minimum atomic boundary must validate the Request/provider relationship, validate amount/currency/business, create or retrieve Payment, create or retrieve the bound Allocation, complete the PaymentRequest, persist provider lineage, and commit once.

Existing AUTH-01/PAY-BASE-03 infrastructure provides the correct PostgreSQL transaction/advisory-lock/authoritative-reload basis, but no current method combines Payment creation, Allocation, and PaymentRequest completion. That missing combination is a prerequisite implementation boundary, not a reason to redesign PAY-BASE.

## 11. Idempotency model

Use durable identities at multiple levels:

- `provider + providerPaymentId` for exactly one Payment;
- `provider + providerOrderId + PaymentRequestId` for intent lineage;
- `PaymentId + InvoiceId + amount` or a deterministic allocation key for exactly one Allocation;
- `PaymentRequestId + providerPaymentId` for completion;
- webhook event ID where supplied for delivery deduplication.

Duplicate callback/webhook processing must retrieve the existing financial result. A changed payload using an existing idempotency identity must reject, not mutate the original financial meaning.

## 12. Concurrency model

The combined completion mutation must use the existing PostgreSQL authoritative mutation boundary. It must serialize:

- callback versus webhook for one provider payment;
- two application processes handling one provider payment;
- Request cancellation/expiry versus provider success;
- another Payment or Credit Note changing Invoice availability;
- another PaymentRequest succeeding concurrently.

No JavaScript-only mutex is sufficient. Live PostgreSQL execution remains an environment requirement for final acceptance, but the structural transaction primitive exists.

## 13. Expiry behavior

An expired Request must not initiate a new provider intent. A verified provider payment initiated while the Request was valid must not disappear merely because the callback arrived after local expiry. Provider order/payment timestamps and bound order identity must be checked. If evidence is genuinely verified and the provider intent was valid, the completion transaction should record the Payment and bound Allocation, subject to current Invoice availability and explicit late-event policy.

## 14. Cancellation race

Cancellation must not discard a real verified payment. The safest model is to prevent cancellation once a provider intent is initiated, or record a durable `providerIntentInitiated` state and route a success-after-cancellation event through the same verified completion/manual-review policy. A cancellation race must never redirect the Payment to another Invoice or silently create an unallocated financial event.

## 15. Partial-payment behavior

A ₹4,000 PaymentRequest for a ₹10,000 Invoice produces one ₹4,000 Payment and one ₹4,000 Allocation, reducing Invoice outstanding to ₹6,000 through existing Payment authority. That Request becomes completed/terminal. A replacement Request may be created for the remaining capacity. The original Request must not become an indefinitely reusable bucket.

## 16. Multiple-request behavior

PAY-REQ-01 reservation permits compatible active requests such as ₹6,000 and ₹4,000 against ₹10,000. If one succeeds, the completion transaction must re-read current Invoice/Payment state. The other Request may complete only if its amount remains valid; otherwise it must fail safely, expire, or require replacement according to the persisted lifecycle policy. Manual Payment, Credit Note, reversal, refund, and concurrent callback effects must be evaluated inside the same authoritative boundary.

## 17. Public token/access model

PAY-REQ-02 requires an opaque cryptographically random public token or signed token separate from `preq_` internal IDs. The token must be scoped to one PaymentRequest, expire with it, expose only minimum Invoice/customer/amount/currency data, and never authorize business-user management operations. Browser-provided Invoice ID, business ID, amount, currency, or success state must not be authoritative.

## 18. Static QR decision

Static business bank QR is not PAY-REQ-02 authority. It may remain a presentation convenience, but without deterministic provider/payment identity it flows through bank statement evidence, Banking candidate matching, and explicit reconciliation. Amount-only matching must never automatically create Payment or Allocation.

## 19. Dynamic QR/UPI decision

Dynamic UPI/QR is a provider-bound presentation of PaymentRequest, not a separate financial authority. It can reuse the same verified Payment → Allocation → completion pipeline only when the provider supplies deterministic Request/order/payment identity and server-verifiable evidence. No new provider should be added in PAY-REQ-02 readiness.

## 20. Direct bank-transfer decision

Direct bank transfer remains Banking-owned for statement/UTR evidence. Payment remains the confirmed receipt authority, and PaymentRequest remains collection intent. Virtual account, UTR, provider reference, or deterministic remittance identity may support future automation, but Banking Match must not become a competing Payment-creation authority without a later explicit package.

## 21. Gateway settlement separation

PAY-REQ-02 can safely stop at verified customer payment → Payment → Allocation → Request completion. Gateway settlement must remain separate:

`Payment → GatewaySettlementItem → GatewaySettlement batch → GatewayFee/GatewayTax → net bank deposit → Banking reconciliation`

For ₹10,000 gross collection, a ₹9,764 net deposit must not be matched directly to the ₹10,000 Invoice. GatewaySettlement, SettlementItem, fee, tax, batch, payout, and bank-line lineage are required before claiming accounting-grade automatic Razorpay settlement reconciliation.

## 22. Refunds/reversals/chargebacks compatibility

Existing Payment reversal/refund authority remains canonical. Future refunds, reversals, disputes, and chargebacks must create explicit financial events and must not reopen or reuse a consumed PaymentRequest. Allocation reversal and Invoice correction must follow existing PAY-BASE/accounting rules. Gateway settlement must later carry fee/refund/chargeback lineage. PAY-REQ-02 must persist enough provider identity to make those later corrections possible.

## 23. Accounting authority

PaymentRequest creation, provider order creation, Pay Now initiation, provider intent, and Payment Allocation are not new journal authorities. Only existing Payment and Accounting services may post financial journals. Razorpay handlers must not post journals directly.

## 24. Banking authority

Verified customer payment is not bank settlement. Banking remains responsible for bank statement evidence and Match/Unmatch. Razorpay callback/webhook handlers must not create Banking Match records. Gateway settlement is a later bridge.

## 25. Tier/entitlement architecture

Existing entitlements already place manual Payments in the base plan and Razorpay collection capability on Standard and above. Preserve that architecture. Do not hard-code a new tier in PAY-REQ-02 readiness. Pro/Business distinctions for dynamic QR, automatic allocation, settlement-aware reconciliation, fees/taxes, and team/API controls should be assigned only after the capabilities are implemented and verified.

## 26. Security findings

Current signature helpers and secret sanitization are useful. Remaining requirements are business-bound merchant credentials, opaque public access, strict Request/order/payment lineage, replay protection, merchant mismatch checks, amount/currency immutability, no secret leakage, no sequential-ID authorization, no open redirects, and duplicate financial-effect prevention.

## 27. Full flow matrices

| Flow | Actor / action | API or method | Authority / persistence | Idempotency | Financial effect / terminal state |
|---|---|---|---|---|---|
| Full Pay Now | Business creates Request; customer starts intent; provider confirms | future Request/public/provider APIs | PaymentRequest then provider then AUTH/PAY transaction | Request key, order ID, payment ID | Payment + bound Allocation; Request completed |
| Partial request | Customer pays requested partial amount | same completion mutation | Payment + PAY-BASE Allocation | provider payment ID + allocation key | Invoice balance reduced by partial amount; Request completed |
| Duplicate webhook | Provider retries same event | webhook handler | same authoritative completion mutation | event/payment/order IDs | Existing result returned; no duplicate effect |
| Failed payment | Provider rejects or customer abandons | provider callback/webhook | provider intent only | order/event ID | No Payment, Allocation, or completion |
| Expired request | Customer attempts after expiry | public/provider initiation | PaymentRequest authority | Request ID/token | Reject new intent; replacement Request required |
| Cancelled request | Customer/provider reports after cancellation | cancellation/completion boundary | authoritative transaction | Request/payment IDs | Verified real payment is handled safely, never discarded or rebound |
| Late verified callback | Provider completed while valid; callback delayed | webhook/provider lookup | provider evidence + completion transaction | payment/order IDs | Payment and bound Allocation may complete after local expiry |
| Callback + webhook race | Two workers confirm same payment | same completion mutation | PostgreSQL authoritative lock/reload | payment ID/event ID | One financial result |
| Invoice balance changed | Other Payment/Credit Note lands first | completion mutation | Invoice/Payment/PAY-BASE authority | request/payment IDs | Reject or safely adjust; never over-allocate |
| Provider settlement | Gateway pays out later | future settlement APIs | GatewaySettlement + Banking | payout/batch/item IDs | Net bank receipt reconciled separately |

## 28. Failure matrix

| Failure | Rollback | Retry | Idempotent replay | Manual review | Financial state |
|---|---|---|---|---|---|
| Provider order creation failure | No local financial mutation | Yes | Request/order key | No unless repeated | No Payment/Allocation |
| Local persistence failure after provider success | Transaction fails | Provider lookup/retry | Order/payment ID | If unresolved | No apparent success |
| Signature/webhook failure | Reject | Yes after valid evidence | Event ID | Possible fraud review | No financial effect |
| Amount/currency/merchant mismatch | Reject | No with same payload | Changed payload rejected | Yes | No financial effect |
| Request expired/cancelled | Reject initiation; completion policy for genuine late payment | Replacement Request | Request/payment ID | Possible race review | No silent discard |
| Invoice already paid/changed | Transaction rejects | Replacement/manual policy | Existing result replayed | Yes if provider captured | No over-allocation |
| Payment creation failure | Transaction rollback | Same event | Payment ID | If provider captured | No partial financial commit |
| Allocation failure | Transaction rollback | Same event | Allocation key | If repeated | No completed Request |
| Completion failure | Transaction rollback | Same event | Request/payment ID | If repeated | No orphaned success state |
| Duplicate callback/webhook | None | Return existing result | Payment/order/event ID | No | Exactly one effect |
| PostgreSQL failure | Rollback | Yes | Same durable identity | If unresolved | No apparent success |
| Response lost after commit | None | Replay | Existing IDs returned | No | One committed financial result |

## 29. Confirmed gaps

1. Business-specific merchant credential authority is not connected to Invoice Razorpay collection.
2. Existing Invoice collection uses a legacy BillingOrder/direct-Payment path rather than PaymentRequest + Allocation.
3. No provider-intent binding exists on PaymentRequest.
4. No public opaque PaymentRequest access surface exists.
5. No atomic Payment + Allocation + Request completion mutation exists.
6. Existing webhook/payment-link handling is not Request-aware.
7. GatewaySettlement, fees, taxes, payout batches, and net-bank lineage do not exist.
8. Live provider and live PostgreSQL behavior are not available for runtime verification.

## 30. Dependency graph

`PAY-REQ-01 committed`
→ `PAY-REQ-02A business merchant credential authority`
→ `PAY-REQ-02B PaymentRequest/provider-intent binding`
→ `PAY-REQ-02C verified Payment + Allocation + completion transaction`
→ `PAY-REQ-02D opaque public Pay Now surface`
→ `dynamic UPI/QR provider presentation`
→ `GatewaySettlement / fee / tax / payout model`
→ `evidence-based Banking auto-reconciliation`
→ `Mobile/Eazy parity`

## 31. Candidate package shortlist

| Package | Decision |
|---|---|
| PAY-REQ-02A — Business Razorpay Credential Authority | Required first |
| PAY-REQ-02B — PaymentRequest Provider Intent Binding | Follows credential authority |
| PAY-REQ-02C — Verified Provider Payment Atomic Completion | Follows intent binding; must use PAY-BASE |
| PAY-REQ-02D — Public Pay Now / customer access | Follows the verified completion path |
| PAY-SETTLE-01 — GatewaySettlement | Later |
| BANK-AUTO-01 — settlement-based reconciliation | Later |

## 32. Selected next package

**PAY-REQ-02A — Business Razorpay Credential Authority**

## 33. Exact implementation boundary

Allowed:

- define the canonical business/company Razorpay credential record and lifecycle;
- connect credential resolution to the business/workspace authority;
- keep secrets server-only and sanitized;
- distinguish test/live mode, active/revoked status, rotation, and merchant/account identity;
- add focused persistence, tenant-isolation, secret-redaction, and credential-resolution tests;
- add only the minimal provider configuration/readiness contract needed by later packages.

Forbidden:

- Pay Now;
- PaymentRequest provider fields or lifecycle changes;
- Razorpay Orders or Payment Links;
- Payment, Allocation, Accounting, Banking, settlement, fees, taxes, QR, UPI, Mobile, Eazy, Android, Expense, or Quotation work;
- tier/pricing changes.

## 34. Required acceptance criteria

- One canonical business/company credential authority exists.
- Platform subscription credentials remain separate from merchant collection credentials.
- Collection paths cannot silently fall back to platform-global credentials for a business payment.
- Tenant/business mismatch is rejected.
- Secrets never appear in API responses, logs, reports, browser payloads, or client state.
- Rotation and revocation are explicit and auditable.
- Test/live mode cannot be confused.
- Persistence failures cannot produce apparent successful credential changes.
- Existing subscription Razorpay behavior remains unchanged.
- Live-provider evidence remains separately required for later Pay Now acceptance.

## 35. Validation results

- Baseline verification: PASS.
- Relevant serial suite: **201 passed, 0 failed, 1 skipped**.
- Skipped test: existing live PostgreSQL concurrency test.
- PaymentRequest, Payment, Allocation, AUTH-01, Razorpay, Accounting, and Banking tests passed.
- No production or test files were modified.

## 36. Environmental limitations

Live Razorpay credentials/provider callbacks were not exercised. Live PostgreSQL multi-process concurrency was not exercised. These are unverified runtime areas, not converted into false passes.

## 37. Git state

`HEAD == origin/main == 95b791e22007c6e86ce3cbdd2395588c907c2843`. No files were staged, committed, pushed, or cleaned. Only this Report 58 is intended to be created by this gate.

## 38. Final verdict

**PHASE 3C.16 PAY-REQ-02 READINESS GATE — ARCHITECTURAL PREREQUISITE REQUIRED**

The committed PAY-REQ-01 foundation is sound. Pay Now implementation must wait for business-specific merchant credential authority, followed by provider-intent binding and atomic verified completion.
