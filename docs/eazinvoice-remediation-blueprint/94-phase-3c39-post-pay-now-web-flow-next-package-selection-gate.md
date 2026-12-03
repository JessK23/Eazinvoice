# PHASE 3C.39 — POST-PAY-NOW WEB FLOW ARCHITECTURE / NEXT-PACKAGE SELECTION GATE

## PHASE

Read-only architecture, authority, security, failure-mode, and next-package selection audit after committed Phase 3.38.

## BASELINE

- Branch: `main`
- `HEAD`: `b03772ea2f0fa3b2640703e0c6bcdc247da0e8d1`
- `origin/main`: `b03772ea2f0fa3b2640703e0c6bcdc247da0e8d1`
- Staging index: empty

The pre-existing Android modification and unrelated/untracked workspace artifacts were excluded from this gate.

## DISCOVERY

The repository confirms that the customer collection chain is now materially complete through the browser surface. The next architectural gap is not another collection surface: it is operational recovery for provider evidence that is captured externally but is not successfully delivered to or completed by the application.

The current webhook endpoint verifies and processes an event synchronously. PAY-ATOMIC is idempotent and safe on replay, but there is no durable provider-event inbox, processing status, retry/replay record, or operator recovery surface for a webhook that is lost, never delivered, or fails before the atomic mutation is committed.

## COMMITTED PAYMENT CHAIN

`Invoice → credit-adjusted outstanding → PaymentRequest → remaining-balance reissue → opaque public token → public lookup → Pay Now Web → checkout preparation → business Razorpay Order → verified provider evidence → PAY-ATOMIC → canonical Payment → Customer Advance → Allocation → A/R → Invoice effect → PaymentRequest completion`.

## PAY NOW WEB AUTHORITY

The committed Pay Now page consumes only the public token projection and public preparation endpoint. Its callback is UX-only and polls authoritative state. It creates no financial state.

## PUBLIC TOKEN AUTHORITY

PaymentRequest public tokens are opaque, persisted, non-sequential, and distinct from internal request, Invoice, business, workspace, customer, request-key, and provider identities. Public lookup accepts only the token and returns a safe projection. Malformed and unknown tokens fail closed.

## BROWSER AUTHORITY

The browser cannot choose the authoritative amount, currency, Invoice, business, customer, provider Order, or completion state. It receives only server-prepared checkout data and can display final success only after the public projection reports terminal completion.

## PROVIDER AUTHORITY

Public preparation creates a Razorpay Order with PaymentRequest lineage, deterministic receipt, and business merchant credentials. Provider identity and uncertain-order recovery are persisted before retry decisions. The browser receives only the public Razorpay key and required Order data.

## PAY-ATOMIC AUTHORITY

The Razorpay webhook resolves provider evidence through `PaymentRequest → Invoice → Business/Workspace`, verifies the business webhook secret and raw body, requires explicit `captured` status, and calls `completeVerifiedProviderPaymentAtomic`. PAY-ATOMIC owns Payment creation/replay, receipt-first accounting, allocation, current A/R capacity, Customer Advance, and PaymentRequest completion.

## STALE / CREDIT NOTE BEHAVIOR

A request for ₹10,000 becomes non-payable when a Credit Note reduces current collectible A/R below ₹10,000. Public preparation rejects it and does not resize or reissue. If an existing Order later captures genuinely, PAY-ATOMIC preserves the money and caps allocation to current capacity. No browser or public route overrides this.

## PARTIAL PAYMENT

An exact ₹4,000 capture against a ₹10,000 request consumes the original request while leaving the Invoice balance at its canonical remaining amount. No automatic replacement request is created by Pay Now.

## OVERPAYMENT

PAY-ATOMIC preserves genuine captured money, allocates only current receivable capacity, and retains excess as Customer Advance. Web and provider callbacks do not cap or discard it.

## SECOND GENUINE PAYMENT

External provider identity is business/provider scoped and replay-safe. A distinct genuine provider Payment remains a distinct Payment; it cannot rebind a completed PaymentRequest.

## LATE PAYMENT

An expired or stale historical Order cannot be initiated again. A genuine late capture is handled by verified evidence and PAY-ATOMIC, preserving money without reopening or rebinding the historical request.

## QR / UPI READINESS

**REQUIRES PREREQUISITE / NOT NEXT.** A dynamic QR/UPI package can reuse PaymentRequest, opaque token, canonical amount, provider intent, evidence identity, and PAY-ATOMIC, but it must define provider-specific intent/evidence and immutable amount semantics. A QR should represent a specific PaymentRequest/provider intent, not become a new amount-only authority. Credit Notes, stale captures, overpayment, late payment, and second payments must follow the existing server rules. It should use a new provider intent or a deliberately defined new request, never mutate historical PaymentRequest amount.

## NOTIFICATION / DELIVERY READINESS

**READY AS A SEPARATE NON-FINANCIAL PACKAGE / NOT NEXT.** The repository has SMTP and business notification/retry mechanisms, but no dedicated PaymentRequest delivery authority that generates and tracks Pay Now links with duplicate-send protection and reissue-aware messaging. Delivery must consume a stable public URL and never roll back or mutate PaymentRequest financial state. It should follow recovery hardening rather than precede it.

## CUSTOMER STATUS / RECEIPT READINESS

**ALREADY COVERED FOR THE CURRENT FLOW.** Public lookup and bounded polling expose safe lifecycle/payment eligibility and authoritative completion. A richer customer receipt/history experience is optional follow-up work, not a prerequisite for current Pay Now correctness.

## PROVIDER RECOVERY READINESS

**REQUIRES PREREQUISITE; SELECTED NEXT.** Provider Order orphan recovery exists for creation uncertainty, and webhook replay is safe when the webhook is delivered. There is no durable captured-provider-event inbox or processing record for an event that is never delivered, fails signature/credential resolution transiently, crashes before PAY-ATOMIC, or encounters a persistence failure after provider capture. There is also no operator/system replay path that can safely re-drive evidence through PAY-ATOMIC.

## SETTLEMENT READINESS

**REQUIRES PREREQUISITE / NOT NEXT.** The repository distinguishes captured Payment from bank settlement conceptually, but no provider payout/settlement identity, batch, gross/net, fee, fee-GST, reversal, dispute, or chargeback authority is established. Settlement must be designed after operational capture recovery and before claiming automated bank settlement.

## BANKING READINESS

**ALREADY COVERED AS RECONCILIATION INFRASTRUCTURE, NOT SETTLEMENT.** Bank accounts, statement import, matching, unmatch, and tenant-safe reconciliation exist. They do not yet model provider settlement batches or gateway deductions. Banking should consume a future settlement authority rather than infer settlement directly from Payment.

## LEGACY COLLECTION PATHS

Legacy authenticated Invoice payment, Invoice payment-link, `/billing/razorpay/order`, `/billing/razorpay/verify`, and generic webhook paths remain intentionally supported compatibility domains. Direct Invoice Payment and legacy links use canonical credit-adjusted outstanding and business-scoped credentials, while the new PaymentRequest flow uses PAY-ATOMIC. The legacy paths are not an alternate completion path for a PaymentRequest, but they remain candidates for eventual migration/retirement because they use direct Invoice payment semantics rather than the new PaymentRequest history.

## SECURITY

The public token is generated from cryptographically random bytes, persisted separately from internal IDs, and compared only against its own authority. Public lookup is rate-limited by the server's general request controls, does not expose secrets or internal financial IDs, and rejects parameter substitution. Provider Order, amount, currency, tenant, and callback tampering are server-controlled. No open redirect or browser completion bypass was found.

## ACCOUNTING

The captured-payment boundary remains receipt-first:

`Dr Bank / Provider Clearing; Cr Customer Advance`

Allocation then moves value:

`Dr Customer Advance; Cr Accounts Receivable`.

No QR, delivery, or recovery package should change these entries. Future settlement must separately move provider clearing to bank and recognize gateway fee/GST components under a new settlement authority.

## PERSISTENCE

Payment, Allocation, Customer Advance, Invoice, and PaymentRequest financial mutations continue to use the existing authoritative persistence boundary. Provider-event recovery is currently absent; the selected package must add operational evidence persistence without becoming a second Payment or Accounting authority.

## CONCURRENCY

The existing financial mutation path retains authoritative reload, transaction/CAS/persistence completion, and PAY-ATOMIC replay protection. Live multi-process PostgreSQL testing remains environmental. The selected recovery package must be idempotent under concurrent webhook delivery and must call the existing PAY-ATOMIC authority rather than introduce a new financial transaction.

## TESTS

Focused post-Pay-Now authority suite: **90 passed, 0 failed**. It covers Pay Now source behavior, public lookup, stale Credit Notes, PaymentRequest lifecycle/reissue, provider intent and recovery, business credentials, webhook completion, provider identity, PAY-ATOMIC, overpayment, allocation, Customer Advance, legacy capacity, and accounting boundaries.

Additional checks:

- `npm run lint`: passed.
- `npm run build`: passed.
- `npm run db:verify-reports`: passed.
- `git diff --check`: passed, with only the pre-existing Android line-ending warning.

## LIVE RAZORPAY

Not run. Live provider credentials and network execution are unavailable. Deterministic webhook, provider intent, recovery, and PAY-ATOMIC tests pass.

## LIVE POSTGRESQL

Not run for multi-process concurrency. The selected package must preserve the existing PostgreSQL authority and be revalidated in that environment when implemented.

## ENVIRONMENTAL LIMITATIONS

The unrelated `db.example.com` document-registry DNS failure remains a known broad-suite environment limitation from the prior baseline. Local report verification passed. No files were changed by this gate except this report.

## ARCHITECTURAL BLOCKERS

No blocker exists in the current Pay Now chain. The blocker before adding more provider surfaces is operational capture recovery: a captured external payment can remain pending indefinitely if webhook delivery or processing fails before PAY-ATOMIC.

## SELECTED NEXT PACKAGE

**PAY-RECOVERY-01 — VERIFIED PROVIDER PAYMENT OPERATIONAL RECOVERY**

## RATIONALE

This is the smallest package that closes the highest-priority remaining risk. QR/UPI would increase provider-entry volume, notifications would improve delivery but not financial completion, and settlement requires a new payout/fee authority. Recovery should first ensure that every captured provider event can be durably observed, retried safely, and routed through the existing PAY-ATOMIC authority without duplicate Payment, Allocation, or accounting effects.

## ALLOWED IMPLEMENTATION BOUNDARY

- Define a durable, tenant-safe provider-event/evidence inbox or equivalent operational recovery record.
- Persist enough verified provider identity and raw-evidence reference to support deterministic replay without storing secrets unnecessarily.
- Add explicit received/verified/processing/completed/retry-required/rejected states and idempotency by provider event/payment identity.
- Route successful replay through existing `completeVerifiedProviderPaymentAtomic`.
- Add safe bounded retry/replay and an operator/system recovery surface with audit status.
- Preserve existing webhook signature verification, business credential selection, provider identity, and PAY-ATOMIC authorities.
- Add focused failure, replay, persistence, tenant-isolation, and concurrent-delivery tests.

## FORBIDDEN SCOPE

- No new Payment, Allocation, Customer Advance, Invoice, Accounting, or settlement authority.
- No QR/UPI, PaymentRequest redesign, Pay Now redesign, delivery/notification, SMS, WhatsApp, or email package.
- No gateway fees/GST, payout batches, Banking reconciliation redesign, or dispute/chargeback implementation.
- No browser-controlled completion or direct provider-to-Payment mutation.
- No legacy Invoice collection retirement or subscription-billing changes.
- No Android, Mobile, Eazy, Expense, Quotation, or tier/pricing changes.

## FILES CHANGED

No production or test files were changed. This gate created only:

`docs/eazinvoice-remediation-blueprint/94-phase-3c39-post-pay-now-web-flow-next-package-selection-gate.md`

## STAGING / COMMIT / PUSH

NONE.

## FINAL VERDICT

**READY FOR PAY-RECOVERY-01 — VERIFIED PROVIDER PAYMENT OPERATIONAL RECOVERY ARCHITECTURE / IMPLEMENTATION PACKAGE.**
