# PHASE 3C.19 — PAY-REQ-02C VERIFIED PROVIDER PAYMENT ATOMIC COMPLETION READINESS GATE

## Baseline

- Branch: `main`
- `HEAD`: `060411a6376f4137e8784e1f7577b5b9120331de`
- `origin/main`: `060411a6376f4137e8784e1f7577b5b9120331de`
- Nothing staged.
- Existing `android/app/build.gradle`, Gradle artifacts, temporary files, screenshots, plugins, and unrelated documents remain outside this gate.
- This report is the only new file introduced by the readiness gate.

## Inspected authorities

### Payment authority

Canonical customer Payments are created by `recordInvoicePayment`. Payment records already carry `gateway`, `gatewayPaymentId`, and `gatewayOrderId`, and `paymentIdempotencyKey` accepts a caller-supplied idempotency key or `gatewayPaymentId`.

However, the existing authority only detects a replay by invoice plus the supplied key. It does not enforce a business/provider/provider-payment uniqueness invariant. It also rejects amounts above the current Invoice balance and requires an Invoice-bound Payment; it cannot represent an unapplied customer receipt.

### Payment Allocation authority

`createPaymentAllocation` is the canonical Allocation authority. It validates direction, business, Invoice/Vendor Bill lineage, currency, Payment availability, target outstanding amount, and allocation idempotency. Its PostgreSQL path uses the existing `mutateState` transaction boundary and authoritative reload/locking.

Allocation is currently separate from Payment creation and does not itself update Invoice payment effects or Accounting. That is safe for PAY-BASE-02 but insufficient for PAY-REQ-02C's combined transition.

### PaymentRequest authority

PaymentRequest is persisted, Invoice-bound, reservation-aware, and owns provider-intent lineage. `completePaymentRequest` is an existing internal mutation, but its current contract only requires a boolean verified-evidence flag and a provider reference. It does not prove that a canonical Payment and Allocation exist or that the completed amount is correct.

### Provider evidence authority

PAY-REQ-02B provides authoritative Razorpay Order → PaymentRequest → Invoice → Business → Workspace resolution, business-scoped webhook verification, deterministic receipt recovery, and no financial effects. It does not persist provider event receipts or provider Payment identity as a financial uniqueness authority.

## Verified payment evidence

PAY-REQ-02C must require server-side verified evidence, not browser success. The minimum evidence should include:

- valid business webhook signature or equivalent server-side Razorpay verification;
- Razorpay Payment ID;
- Razorpay Order ID;
- captured status;
- expected amount in minor units;
- expected currency;
- PaymentRequest, Invoice, business, and workspace lineage;
- deterministic receipt/provider Order lineage;
- provider event ID where available;
- merchant credential authority matching the resolved business.

`authorized` is not sufficient for receipt recognition unless the provider contract proves capture. `captured` is the minimum normal state. `failed`, `refunded`, and non-captured states must not create a new captured Payment. Refunds and reversals belong to existing/future reversal authorities.

## Merchant identity

Business webhook-secret verification establishes authenticity relative to the configured business secret, but `merchantAccountId` is currently configuration metadata, not provider-verified identity. Live Razorpay evidence is unavailable. PAY-REQ-02C must fail closed if the provider payment/order cannot be tied to the resolved business credential domain. It must not claim that configuration metadata alone proves provider merchant identity.

## Payment idempotency and event idempotency

The existing `gatewayPaymentId` field is useful lineage but is not unique-enforced. PaymentRequest idempotency keys and Allocation idempotency keys are not a sufficient substitute for external provider identity.

The required invariant is at least:

`businessId + provider + providerPaymentId → one canonical Payment`

Provider Order ID should also be checked against the bound PaymentRequest. Provider event ID may be persisted as a replay receipt, but event ID and Payment ID are distinct identities: different events can describe the same payment, while one event must not be allowed to create a second payment.

## Atomicity

The current architecture cannot guarantee the required single transition. `recordInvoicePayment` mutates Payment, Invoice status, and Accounting effects through its own path. `createPaymentAllocation` is a separate mutation. `completePaymentRequest` is another separate mutation. There is no existing operation that atomically re-reads PaymentRequest and Invoice, creates/retrieves Payment, creates/retrieves Allocation, applies Invoice effects, completes PaymentRequest, and persists provider lineage in one authoritative transaction.

Persistence/CAS can reject stale ordinary writers, but that is not equivalent to one coherent Payment + Allocation + PaymentRequest transaction. A failure after Payment creation can leave a partial financial state or force unsafe compensating logic.

## Transaction design required after the selected prerequisite

The eventual transaction should be:

1. Verify Razorpay evidence outside the database transaction.
2. Pass only verified, normalized evidence into the authoritative mutation.
3. Re-read and lock PaymentRequest, Invoice, provider identity state, and relevant Payment/Allocation state.
4. Verify active/expired/cancelled compatibility, Order/PaymentRequest/Invoice/business/workspace lineage, amount, currency, captured status, and merchant authority.
5. Enforce external provider-payment uniqueness.
6. Create or retrieve the canonical Payment.
7. Create or retrieve exactly one canonical Allocation.
8. Apply existing Invoice payment effects and Accounting behavior.
9. Complete PaymentRequest only after the Payment and Allocation are present.
10. Persist provider payment/event lineage.
11. Commit all state together; roll back all state on any failure.

No external Razorpay HTTP call should occur while holding the transaction.

## Concurrency

The existing PAY-BASE-03 boundary is structurally suitable for authoritative state mutation, but Payment creation is not currently using it as a combined operation. Two workers can independently pass Payment/Invoice validation before separate mutations. The selected prerequisite must establish external identity protection before 02C; the later atomic completion package must serialize the entire financial transition.

## Duplicate payment handling

The same captured provider Payment ID, including retries, browser/webhook duplication, different event IDs, or concurrent workers, must resolve to one Payment and one Allocation. Existing code does not provide that guarantee globally.

## Second genuine payment

A second genuinely captured Payment is not the same as a duplicate webhook. It represents real money and must not be discarded, silently rebound, or overwritten merely because the PaymentRequest is completed. The current model has no safe unapplied customer Payment/customer-credit state. A second genuine payment therefore requires an explicit manual-review/unapplied-receipt policy before 02C can safely handle it.

## Overpayment

`validatePaymentApplication` rejects a Payment larger than the current Invoice balance. That protects Invoice state but cannot represent a genuine excess receipt. No authoritative unapplied customer receipt or customer-credit path exists for this collection flow. PAY-REQ-02C must not truncate or discard the excess.

## Partial PaymentRequest

The intended ₹4,000 PaymentRequest against a ₹10,000 Invoice is compatible with existing Payment and Allocation concepts: create a ₹4,000 Payment, allocate ₹4,000, complete the request, and leave ₹6,000 outstanding. The transaction must re-read the Invoice and reservation state at completion.

## Expiry / late payment

Expiry currently blocks fresh provider initiation but preserves existing provider lineage. A genuine captured payment arriving after local expiry must not be discarded. PAY-REQ-02C needs a policy that recognizes valid late money while preventing a new collection. If allocation is still valid, it may complete normally; if the Invoice or request state is incompatible, it requires manual review/unapplied handling. The current model cannot safely express the latter.

## Cancellation race

PAY-REQ-02B blocks cancellation once provider intent exists, which closes the main local cancellation race. The eventual completion transaction must still re-read PaymentRequest and reject destructive cancellation/completion races atomically. A captured payment must not be lost because cancellation won a stale-snapshot race.

## Partial-state recovery

The current model can represent partial states such as Payment without Allocation and PaymentRequest active after independent operations. It has no canonical repair/replay operation for these states. PAY-REQ-02C must not create a second Payment while repairing them; the prerequisite work must define deterministic retrieve-or-create behavior.

## Accounting authority

Existing customer Payment posting uses the `bank_clearing` account against Accounts Receivable. This is compatible with recording gross captured customer Payment without claiming bank settlement. No Razorpay fee, GST-on-fee, or settlement journal should be added to 02C.

## Banking authority

Banking remains separate. Captured Razorpay payment is not evidence that net funds reached the bank. PAY-REQ-02C must create no bank statement match, settlement, or auto-reconciliation.

## Gateway settlement

Gateway Settlement remains future work. The existing clearing-account representation is sufficient to avoid falsely treating capture as bank cash, but gateway fee, tax, batch, settlement date, and net-bank reconciliation are not part of 02C.

## Refunds / reversals

PaymentRequest should remain completed/consumed after capture. Existing Payment reversal/refund authorities should handle later refunds, reversals, or chargebacks without reopening the PaymentRequest.

## Security findings

- Browser success is not a sufficient authority.
- Provider notes and client fields require persisted lineage validation.
- Platform credentials must remain excluded.
- Payment ID uniqueness must be business/provider scoped.
- Signature verification must be followed by amount, currency, Order, PaymentRequest, Invoice, business, workspace, captured-state, and replay checks.
- No secrets may enter notes, Payment metadata, logs, reports, or audit records.

## Failure matrix

| Failure | Result | Financial record | Request state |
|---|---|---|---|
| Invalid signature | Fail closed | None | Unchanged |
| Unknown PaymentRequest | Fail closed | None | Unchanged |
| Unknown Order | Fail closed/manual review | None | Unchanged |
| Order mismatch | Fail closed | None | Unchanged |
| Missing Payment ID | Fail closed | None | Unchanged |
| Amount/currency/Invoice/business/workspace mismatch | Fail closed | None | Unchanged |
| Merchant credentials unavailable | Fail closed | None | Unchanged |
| Not captured | Ignore/retry provider evidence | None | Unchanged |
| Duplicate event | Replay existing result | None or existing | Existing |
| Duplicate Payment ID | Replay canonical Payment/Allocation | Existing only | Existing |
| Concurrent duplicate | One commit; other replays | One Payment/Allocation | Completed once |
| Payment already exists | Retrieve, do not create | Existing | Continue validation |
| Allocation already exists | Retrieve, do not create | Existing | Continue validation |
| Payment exists, Allocation absent | Atomic repair/replay or manual review | No duplicate Payment | Not completed until safe |
| Allocation failure | Transaction rollback | None from attempted transition | Not completed |
| Payment persistence failure | Transaction rollback/recovery | None from attempted transition | Not completed |
| Completion failure | Transaction rollback | None from attempted transition | Not completed |
| Concurrent Invoice change | Re-read and reject/retry | None from failed attempt | Not completed |
| Invoice already paid | No blind allocation; manual review for genuine money | Unapplied/manual only if supported | Completed state preserved |
| Expired request with valid payment | Recognize only through explicit late-payment policy | Payment/manual review | No discard |
| Cancellation race | Transaction decides from fresh state | No loss of captured money | Completed or review |
| Second genuine Payment ID | Never discard; unapplied/manual-review path required | Only if supported safely | First request remains consumed |
| Refund after completion | Existing refund/reversal authority | Refund/reversal only | Remains completed |
| Provider 5xx during lookup | Recovery/manual review | None | Not completed |
| PostgreSQL rollback | All-or-nothing rollback | None from failed transaction | Original state |

## Idempotency matrix

| Scenario | Required canonical outcome |
|---|---|
| Same webhook event twice | One Payment, one Allocation; second replays |
| Different events, same Payment ID | Same canonical Payment; no duplicate Allocation |
| Browser verification then webhook | One canonical transaction; second replays |
| Webhook then browser verification | One canonical transaction; second replays |
| Two simultaneous webhook workers | PostgreSQL transaction/identity boundary permits one commit |
| Provider retry after local response failure | Retrieve by provider Payment ID; no new Payment |
| Payment exists, Allocation missing | Atomic retrieve-or-repair; no duplicate Payment |
| Payment + Allocation exist, Request incomplete | Complete only after fresh validation; otherwise manual review |
| Request completed, duplicate evidence | Replay existing result; never create another Payment |
| Two distinct captured Payment IDs | Do not discard or allocate implicitly; explicit unapplied/manual-review policy |

## Architectural blockers

1. No authoritative external provider-payment uniqueness invariant.
2. No atomic Payment + Allocation + Invoice effect + PaymentRequest completion operation.
3. No safe unapplied/overpayment/customer-credit representation for a second genuine captured payment or late incompatible payment.
4. No persisted provider-event receipt authority; event IDs must supplement, not replace, Payment ID uniqueness.
5. PaymentRequest completion is too permissive to serve as the financial completion boundary unchanged.

## Selected next package

**PAY-IDEM-01 — External Provider Payment Identity / Idempotency Authority**

This is the smallest first prerequisite. It should establish canonical provider-payment identity and uniqueness before any financial completion package is allowed to create Payments from Razorpay evidence.

PAY-ATOMIC-01 and PAY-OVERPAY-01 remain subsequent prerequisites; they are not bundled into this selection.

## Why this package first

Without provider-payment identity, the system cannot guarantee that repeated or concurrently delivered evidence for one real Razorpay Payment produces one canonical Payment. Atomic completion built on that ambiguity would still be unsafe. Establishing identity first gives the later transaction a stable retrieve-or-create key.

## Allowed implementation boundary

- canonical Payment provider-lineage fields and normalization;
- business/provider/providerPaymentId uniqueness authority;
- provider Order consistency checks;
- optional provider-event receipt identity, clearly distinct from Payment ID;
- authoritative persistence and migration/compatibility handling for existing Payments;
- focused identity/idempotency tests and report updates for the selected package.

## Forbidden scope

PAY-REQ-02C implementation, Payment+Allocation completion, public Pay Now, anonymous tokens, QR, UPI UI, GatewaySettlement, gateway fees/taxes, bank auto-reconciliation, tier changes, Mobile, Android, Eazy, Expense, Quotation, subscription redesign, and unrelated Web UI.

## Required acceptance evidence

- one provider Payment ID cannot create two Payments across different invoices;
- same Payment ID with different business/provider/order/amount/currency fails closed;
- concurrent duplicate identity attempts converge to one canonical Payment;
- different event IDs for one Payment converge safely;
- existing manual and vendor Payment idempotency remains unchanged;
- no PaymentRequest, Allocation, Invoice, Accounting, or Banking effects are introduced;
- persistence failure remains caller-visible;
- live PostgreSQL remains separately classified if unavailable.

## Test plan for PAY-IDEM-01

Add focused tests for duplicate provider Payment ID, cross-business replay, changed Order/amount/currency, different event IDs, browser/webhook ordering, concurrent attempts, persistence failure, legacy Payment compatibility, secret redaction, and no financial side effects. Re-run Payment, Allocation, PaymentRequest, provider-intent, credential, AUTH-01, Accounting, Banking, lint, build, mobile, report verification, and serial regression suites.

## Environmental limitations

- LIVE RAZORPAY: `UNVERIFIED — ENVIRONMENTAL`; no live credentials/provider payload verification.
- LIVE POSTGRESQL: `UNVERIFIED — ENVIRONMENTAL`; live cross-process transaction execution unavailable.
- Broad serial testing retains the known `db.example.com` DNS-dependent PostgreSQL registry failure and the existing live concurrency skip where applicable.

## Final verdict

**PAY-REQ-02C IS NOT READY FOR IMPLEMENTATION.** Select `PAY-IDEM-01 — External Provider Payment Identity / Idempotency Authority` first. Do not implement PAY-REQ-02C, do not add public Pay Now, and do not commit this readiness report until the result has been reviewed.
