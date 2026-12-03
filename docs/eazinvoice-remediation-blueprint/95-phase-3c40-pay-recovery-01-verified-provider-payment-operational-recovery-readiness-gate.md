# PHASE 3C.40 — PAY-RECOVERY-01 VERIFIED PROVIDER PAYMENT OPERATIONAL RECOVERY READINESS GATE

## PHASE

Read-only implementation-readiness and architecture gate for PAY-RECOVERY-01. No production code, tests, staging, commit, or push was performed.

## BASELINE

- Branch: `main`
- `HEAD`: `b03772ea2f0fa3b2640703e0c6bcdc247da0e8d1`
- `origin/main`: `b03772ea2f0fa3b2640703e0c6bcdc247da0e8d1`
- Index: empty

Report 94 remains unchanged. The pre-existing Android modification and unrelated workspace artifacts remain outside scope.

## CURRENT WEBHOOK AUTHORITY

The current `/webhooks/razorpay` handler reads the exact raw body, parses it, derives candidate provider/payment/order and PaymentRequest lineage, resolves business credentials, verifies the raw-body HMAC signature, and then either:

- calls `completeVerifiedProviderPaymentAtomic` for PaymentRequest evidence;
- activates an older subscription/invoice billing order; or
- records a legacy gateway Invoice payment.

For the new PaymentRequest path, the successful chain is:

`raw webhook → business credential selection → signature verification → provider evidence/lineage checks → explicit captured check → PAY-ATOMIC`.

The current handler does not durably persist the incoming event before processing. It returns success only after synchronous processing completes; errors return 4xx/5xx and depend on provider retry behavior.

## CURRENT FAILURE GAP

There is no durable provider-event inbox or operational recovery record. If the process crashes after HTTP receipt, during credential lookup, after verification, before PAY-ATOMIC, during a persistence failure, or after PAY-ATOMIC commits but before the HTTP response, the application has no local event record from which to inspect or replay the work. PAY-ATOMIC is replay-safe when invoked, but it cannot recover evidence that was never durably retained.

Existing provider Order orphan recovery solves uncertain Order creation, not captured Payment webhook delivery or processing recovery. Existing background schedulers cover recurring invoices and business notifications; no provider-event retry worker exists.

## PROVIDER EVENT IDENTITY

The preferred operational uniqueness key is:

`provider + merchant/business credential identity + provider event ID`

when Razorpay supplies a stable event ID/header. Because the current repository does not consistently consume or persist a provider event ID, the implementation must support a deterministic fallback:

`provider + business/merchant identity + event type + provider Payment ID + provider Order ID + exact-payload hash`

The event type remains part of the inbox identity because `payment.authorized` and `payment.captured` can legitimately refer to the same provider Payment while representing different processing events. Financial identity remains the existing business-scoped `(provider, providerPaymentId, providerOrderId)` enforced by PAY-IDEM/PAY-ATOMIC. A duplicate event must not create a duplicate financial effect; a distinct legitimate event must not be collapsed merely because it references the same Payment.

Business/merchant scope is mandatory. An event cannot be retried against another business, workspace, Invoice, or PaymentRequest.

## RAW EVENT AUTHORITY

The safe design is to persist the exact raw body, signature, provider, receipt timestamp, candidate lineage, and payload hash in a dedicated operational inbox before attempting verification. This preserves enough evidence to retry after a process crash and preserves the exact bytes required for HMAC verification.

The pre-verification record is untrusted workflow data, not financial truth. Candidate business/request/order fields derived from the payload must be marked unverified and cannot be used to complete money movement. Raw payload access must be restricted, excluded from application logs, and protected by retention limits. Secrets are not part of the payload authority; unnecessary PII should be redacted from display projections while exact raw bytes remain available only to the verification worker/operator authority.

## VERIFICATION AUTHORITY

Signature verification remains the existing raw-body HMAC authority. The recovery layer must never convert a browser callback, provider Payment ID, Order ID, or persisted `received` row into captured truth.

The record should retain `signatureVerifiedAt`, credential/business fingerprint, verification outcome, and the signature/header metadata needed for audit. Retries should re-verify unverified records. If the original business credential is rotated and the old verification context cannot be reconstructed, the event must become manual-review/terminal rather than being trusted or blindly retried. A verified record may be replayed through PAY-ATOMIC without redoing financial logic, but the verification result itself remains operational evidence only.

## RECOVERY LIFECYCLE

Recommended states:

- `received`: raw event durably stored; no verification or financial meaning.
- `verified_pending`: signature and safe lineage checks passed; awaiting PAY-ATOMIC processing.
- `processing`: one PostgreSQL claim currently owns the attempt.
- `retryable_failure`: processing failed for a transient/persistence reason; eligible after backoff.
- `completed`: PAY-ATOMIC returned successfully or converged idempotently; this means processing converged, not that the inbox created money.
- `terminal_failure`: malformed, invalid, conflicting, unauthorized, or unrecoverable evidence; no automatic retry.
- `manual_review`: evidence may be genuine but authority cannot be reconstructed safely.

Immutable after insertion: provider/event identity, raw body/hash, signature, candidate lineage, and tenant binding once verified. Mutable workflow fields: state, attempt count, claim lease, last error, next retry time, verification/processed timestamps, and safe processing result metadata.

## PAY-ATOMIC COMPOSITION

Recovery must not reimplement Payment creation, receipt accounting, Allocation, Invoice effect, or PaymentRequest completion. It must call the existing `completeVerifiedProviderPaymentAtomic` API with evidence already verified and lineage already resolved.

The recovery claim transaction and PAY-ATOMIC financial transaction must be separate. The inbox worker should claim one row with PostgreSQL row lock/CAS, release the claim transaction, call PAY-ATOMIC without provider network calls inside that financial transaction, then update the inbox row to `completed` or a classified failure. If the process crashes after PAY-ATOMIC commits and before the inbox update, a retry calls PAY-ATOMIC again and converges through existing external identity/idempotency.

Nested Store mutations or a second financial transaction authority are not acceptable.

## PROVIDER RETRY

Razorpay webhook retry and internal retry may both target the same event. The durable identity constraint must converge them to one inbox record. A provider retry after `completed` receives an idempotent success/acknowledgement. A retry after `retryable_failure` claims the existing record; it never creates a second PaymentRequest, Order, Payment, journal, Allocation, or A/R effect.

## INTERNAL RETRY

Internal retry is allowed only for `verified_pending`, expired `processing` leases, and `retryable_failure`. It must be backoff-limited and claim-based. Operator retry is a request to reprocess evidence, not permission to declare captured, paid, allocated, or completed.

## OPERATOR RECOVERY

An API-only authenticated operator/admin surface is sufficient for this phase: list safe summaries of retryable/manual-review events, inspect failure reason and non-secret lineage, and request a retry. No UI is required initially. Operator identity, tenant scope, action, and outcome must be audited. No operator endpoint may accept a manual financial-success flag or arbitrary Payment/Invoice/PaymentRequest substitution.

## SYSTEM RETRY

The repository has interval-based background schedulers but no general durable queue. PAY-RECOVERY-01 should reuse the existing scheduler pattern with a bounded recovery worker that claims due inbox records using PostgreSQL, rather than inventing a second queue. The worker must remain safe with multiple application instances through database claims, leases, CAS/versioning, and retry timestamps; process-local mutexes are insufficient.

## FAILURE CLASSIFICATION

| Condition | Classification |
| --- | --- |
| Database unavailable, timeout, persistence/CAS failure | Retryable |
| Temporary credential/provider lookup failure | Retryable if lineage is already trusted; otherwise manual review |
| PAY-ATOMIC transient failure | Retryable |
| Invalid signature, malformed raw body, unknown provider event | Terminal/security failure |
| Unknown business/merchant or missing trusted lineage | Manual review or terminal, never blind retry |
| Amount/currency/order/payment identity mismatch | Terminal/manual review; no automatic retry |
| Provider identity conflict | Terminal/manual review |
| Stale, expired, or cancelled PaymentRequest with genuine captured evidence | Process through PAY-ATOMIC; not a failure if evidence is valid |
| Already completed PaymentRequest or duplicate provider Payment | Idempotent convergence through PAY-ATOMIC |
| Second genuine Payment | Valid distinct financial event; process through PAY-ATOMIC without rebinding history |

Permanent security and lineage failures must not be retried blindly.

## CRASH MATRIX

| Crash point | Durable state | Financial state | Recovery result |
| --- | --- | --- | --- |
| Before inbox persistence | None | None | Provider retry or external re-ingest required |
| After inbox persistence, before verification | `received` | None | Re-verify raw bytes |
| During credential resolution | `received`/retryable | None | Retry if safe; otherwise manual review |
| During signature verification | `received` | None | Retry verification; fail closed |
| After verification | `verified_pending` | None | Claim and process |
| Before PAY-ATOMIC | `processing` lease | None | Expired lease becomes retryable |
| During PAY-ATOMIC | `processing` | Transaction commits or rolls back atomically | Retry converges through PAY-ATOMIC |
| After Payment before accounting | Not independently possible inside PAY-ATOMIC | Rollback on failure | Retry; no partial Payment authority |
| After receipt before Allocation | Not independently possible inside PAY-ATOMIC | Rollback on failure | Retry; no partial accounting |
| After Allocation before completion | Not independently possible inside PAY-ATOMIC | Rollback on failure | Retry; no partial request completion |
| After financial commit, before inbox completion | `processing` lease | Complete financial state | Retry is idempotent; mark completed |
| Before HTTP response | Inbox/financial state durable | Complete or rolled back | Provider retry converges |
| During retry | Claim lease | Existing PAY-ATOMIC rules | Another worker waits or claims after lease expiry |
| Concurrent duplicate retry | One claimed inbox row | One PAY-ATOMIC identity | Duplicate request converges safely |

## POSTGRESQL PERSISTENCE

Use a dedicated PostgreSQL-backed operational table/migration, not a second JSON-only financial store. The table should include immutable provider/event identity, raw body or protected exact-evidence storage, raw hash, signature metadata, candidate and verified tenant lineage, event type, Payment/Order IDs, status, attempt/lease fields, timestamps, next retry, error code/message, and safe result metadata.

Required constraints/indexes include unique provider/merchant/event identity, a deterministic fallback identity, business/status/next-retry lookup, and provider Payment identity lookup. Production must fail closed if the operational inbox cannot be persisted; a successful webhook response must not precede inbox acceptance.

Likely implementation touchpoints are one new migration, the PostgreSQL persistence/sync authority, Store/API recovery methods, the webhook handler, and focused tests. Exact files must be confirmed during implementation; no files are approved or changed by this gate.

## CONCURRENCY

Use PostgreSQL `FOR UPDATE SKIP LOCKED` or equivalent claim/CAS with a lease and version. Two workers may observe one event, but only one owns the processing attempt. Financial correctness still comes from PAY-ATOMIC's existing authoritative transaction and external identity idempotency. No JavaScript mutex can be the authority.

## LATE PAYMENT

Valid late captures remain processable. Recovery must not reopen the request or discard money; PAY-ATOMIC allocates current capacity and preserves excess Customer Advance.

## STALE PAYMENTREQUEST

Expired/cancelled/stale requests are not automatically failures if the provider evidence is genuine and lineage is valid. They are routed through existing PAY-ATOMIC semantics. Invalid or unresolvable lineage is manual review/terminal, not a blind retry.

## SECOND GENUINE PAYMENT

A second genuine provider Payment is a distinct provider identity and must be preserved. The recovery record cannot collapse it merely because the PaymentRequest is already completed.

## OVERPAYMENT

Recovery does not decide allocable amount. PAY-ATOMIC preserves the captured Payment, caps Allocation to current A/R, and leaves excess as Customer Advance.

## SECURITY

The inbox must preserve signature verification, business credential selection, tenant isolation, and provider identity checks. Raw events must not be logged or exposed through operator summaries. Retry endpoints require operator authority and cannot alter immutable lineage. Event replay, Order substitution, Payment substitution, amount/currency tampering, and cross-business injection must fail closed.

## AUDIT / RETENTION

Use mutable workflow rows with immutable identity/evidence fields. Keep successful rows for audit and replay-convergence evidence. Define bounded raw-body retention and safe redaction/projection; do not delete identity/result history merely because processing completed. Secrets must never be stored as recovery fields.

## ACCOUNTING

Recovery itself posts nothing. It invokes the existing accounting boundary only through PAY-ATOMIC:

`Dr provider clearing / 1110; Cr Customer Advance / 2110`

then:

`Dr Customer Advance / 2110; Cr Accounts Receivable / 1100`.

No settlement, gateway fee, GST, refund, or Banking accounting belongs in PAY-RECOVERY-01.

## API / SERVER BOUNDARY

Likely minimal production boundary:

- webhook ingress/processing orchestration in `apps/api/src/server.js`;
- operational recovery Store/API methods in `apps/api/src/store.js` and `apps/api/src/index.js`;
- PostgreSQL migration and persistence/sync integration under `database/migrations/` and the existing Postgres authority;
- focused recovery/provider tests;
- one completion report.

No Web Pay Now changes are required unless implementation discovers a direct recovery-state display need; that would require a separate scope decision.

## TEST PLAN

PAY-RECOVERY-01 must add executable coverage for:

1. First valid webhook.
2. Duplicate webhook.
3. Concurrent duplicate webhook.
4. Event persistence across restart.
5. Verification failure.
6. Unknown business.
7. Invalid signature.
8. PAY-ATOMIC transient failure.
9. Retry after failure.
10. Retry after financial commit but before inbox completion.
11. Same provider Payment replay.
12. Conflicting provider identity.
13. Amount mismatch.
14. Currency mismatch.
15. Stale request capture.
16. Expired request capture.
17. Cancelled request capture.
18. Credit Note after Order creation.
19. Partial current capacity.
20. Zero current capacity.
21. Overpayment.
22. Second genuine Payment.
23. Operator retry.
24. Unauthorized operator retry.
25. Cross-business retry.
26. Persistence failure.
27. No duplicate Payment.
28. No duplicate journal.
29. No duplicate Allocation.
30. No duplicate A/R effect.
31. No duplicate Customer Advance effect.
32. No duplicate PaymentRequest completion.

Existing provider-intent, provider-identity, PAY-ATOMIC, allocation, Customer Advance, Credit Note, PaymentRequest, and persistence tests should be retained and reused as regression coverage.

## REGRESSION RESULTS

The focused post-Pay-Now authority suite passed **90/90**. `npm run lint`, `npm run build`, `npm run db:verify-reports`, and `git diff --check` passed. No files were modified by these checks.

## LIVE RAZORPAY

Not run; live credentials/network access are unavailable.

## LIVE POSTGRESQL

Not run for multi-process recovery claims. The implementation must validate durable claims and restart behavior against the real PostgreSQL authority.

## ENVIRONMENTAL LIMITATIONS

The known unrelated `db.example.com` DNS failure remains a prior broad-suite limitation. Local report verification passed. No live provider or multi-process recovery environment was available.

## ARCHITECTURAL BLOCKERS

No smaller prerequisite is required. The current PAY-ATOMIC and provider-identity authorities are sufficient to implement recovery, provided recovery remains operational evidence/workflow and does not create a second financial authority.

## IMPLEMENTATION DECISION

**READY FOR PAY-RECOVERY-01 IMPLEMENTATION**

## ALLOWED IMPLEMENTATION BOUNDARY

- PostgreSQL-backed provider-event/evidence inbox.
- Stable provider-event identity and tenant/business constraints.
- Raw-event retention sufficient for exact verification, with protected storage and safe projections.
- Explicit verification, claim, retry, manual-review, and completed workflow states.
- PostgreSQL lease/CAS/row-lock concurrency.
- Bounded system/operator retry and audit.
- Invocation of existing verified evidence plus `completeVerifiedProviderPaymentAtomic` only.
- Focused tests and one completion report.

## FORBIDDEN SCOPE

No QR/UPI, notification/email/SMS/WhatsApp delivery, settlement, payouts, gateway fees/GST, Banking redesign, Payment/Allocation/Accounting/Customer Advance/PaymentRequest redesign, Pay Now Web redesign, Mobile/Android, tier/subscription, Expense, Quotation, or Eazy work.

## FILES CHANGED

No production or test files were changed. This gate created exactly one report:

`docs/eazinvoice-remediation-blueprint/95-phase-3c40-pay-recovery-01-verified-provider-payment-operational-recovery-readiness-gate.md`

## STAGING / COMMIT / PUSH

NONE.

## FINAL VERDICT

**READY FOR PAY-RECOVERY-01 IMPLEMENTATION**
