# Phase 3C.30 / PAY-REQ-03 — Remaining-Balance PaymentRequest Reissue Readiness Gate

## Verdict

**STOP — PREREQUISITE REQUIRED BEFORE PAY-REQ-03A IMPLEMENTATION**

The PaymentRequest lifecycle and PAY-ATOMIC composition are structurally suitable for remaining-balance reissue, but the current Store-level Invoice outstanding authority is not complete enough. PaymentRequest creation reads `Invoice.balanceAmount`; posted Credit Notes reduce Accounts Receivable and are included by the reporting receivables calculation, but do not update `Invoice.balanceAmount`. A remaining-balance request could therefore be issued for more than the current receivable.

## Baseline

Verified baseline:

```text
HEAD        = 2170828d4977a17ef1c47f48b9fc6d96cee8a165
origin/main = 2170828d4977a17ef1c47f48b9fc6d96cee8a165
branch      = main
```

No production code, tests, Android files, or unrelated artifacts were modified. Only this readiness report was created. Nothing was staged, committed, or pushed.

## Current PaymentRequest authority

PaymentRequest creation is invoice-bound and provider-neutral. It validates Invoice status, business/workspace lineage, currency, positive amount, current `Invoice.balanceAmount`, active reservations, and request-key idempotency. Provider intent creation is a separate lifecycle with `creating`, `created`, `failed`, and `recovery_required` states. Completion is immutable and is governed by verified canonical Payment, receipt-first Accounting, and PAY-ATOMIC.

Completed, expired, and cancelled requests remain historical records. Expiry is derived from `expiresAt`; cancellation is blocked once provider intent initiation has started.

## Remaining-balance authority

The intended rule is correct:

```text
current authoritative receivable outstanding
→ new PaymentRequest amount
```

It must not reuse the original request amount or accept a browser-supplied amount.

The current implementation is not ready for that rule. `createPaymentRequestLocal` calls `documentOutstandingMinor("INVOICE", invoice)`, which reads `invoice.balanceAmount`. A posted ₹1,000 Credit Note against a ₹10,000 Invoice leaves the Store Invoice balance at ₹10,000, although the reporting receivables authority calculates the net outstanding as ₹9,000. This is a material authority mismatch, not a cosmetic reporting issue.

## Active-request uniqueness

The current Store permits multiple active requests for one Invoice as long as their aggregate reserved amount does not exceed the current balance. Existing tests intentionally demonstrate two active requests of ₹6,000 and ₹4,000.

For remaining-balance reissue, the safer rule is one active collection request per Invoice/business at a time, with repeated creation returning the existing compatible request. Historical completed, expired, and cancelled requests should not block a new request. This rule should be implemented under the existing PostgreSQL mutation boundary rather than with a process-local lock.

## Reissue rule

After Request A captures ₹4,000 against a ₹10,000 Invoice:

- Request A remains completed and immutable.
- The Invoice remains the receivable document.
- Current outstanding is ₹6,000.
- A new Request B may be explicitly created for ₹6,000.
- Request B receives its own provider intent and Order.
- Request B creates no Payment, Allocation, journal, A/R mutation, or Banking effect.

Automatic creation or delivery immediately after partial payment is not recommended. A business action such as “Send Remaining Balance Link” should create the new request; link delivery should remain a separate authority.

## Stale requests

If the balance changes before capture, a provider request can become stale. New initiation should be prevented when the persisted provider Order amount no longer matches the current permitted collection amount. A genuinely captured stale payment must not be discarded: PAY-ATOMIC should recognize it, allocate only current capacity, and preserve any excess as Customer Advance.

If a Credit Note, Payment, reversal, refund, or other receivable event changes the balance after Request B creation, the system must not mutate B’s historical amount. It should either prevent a new provider initiation, mark the intent for controlled recovery, or accept genuine captured money through PAY-ATOMIC.

## Partial, exact, and overpayment behavior

- Partial Request B capture consumes B and leaves the current Invoice balance for a future Request C.
- Exact Request B capture closes the Invoice with no further request.
- Overpayment allocates only current Invoice capacity and leaves the remainder as Customer Advance.
- Zero outstanding prevents a new request.
- Void, cancelled, deleted, or otherwise ineligible Invoices prevent new collection requests.

PAY-ATOMIC already supports these financial outcomes without creating replacement requests.

## Expiry, cancellation, and late capture

An expired or cancelled request remains immutable historical evidence and should not block a new request for the current balance. A genuine late capture remains financially recognizable through PAY-ATOMIC and must not reopen or rebind the old request. If a newer Request C exists, the late payment should be allocated only against current capacity; conflict and stale-state handling must remain fail-closed.

## Idempotency and concurrency

Current idempotency is request-key based. Repeating the same key replays, but different keys can create multiple active requests when aggregate reservation permits. PAY-REQ-03A needs a deterministic Invoice/business collection-intent identity for remaining-balance creation and must perform the read, amount derivation, active-request check, and insert inside one PostgreSQL authoritative mutation.

The existing advisory lock, authoritative reload, row lock, CAS/version protection, and transaction boundary are sufficient structurally. No process-local financial lock is needed.

## Provider Order and accounting boundary

Every new PaymentRequest should receive a new provider Order because amount, request identity, receipt, and lifecycle are new. Existing Order reuse would violate provider-intent lineage.

Creating or reissuing a PaymentRequest must create no Payment, Allocation, journal, Customer Advance, A/R, Banking, settlement, fee, GST, or Invoice effect. Verified captured evidence must continue through PAY-ATOMIC only.

## Reporting and history

The existing structures can represent Request A → Payment A → outstanding → Request B → Payment B, but explicit request-to-request lineage is not currently required if every request remains permanently Invoice-bound and has immutable provider/payment references. Optional `previousPaymentRequestId` or sequence metadata may improve audit navigation later, but it is not required for the first safe implementation.

## Mandatory race matrix result

- A: partial ₹4,000 against ₹10,000 — PAY-ATOMIC passes.
- B: new ₹6,000 request — conceptually valid, but credit-adjusted outstanding authority is unresolved.
- C/D/X/Y/Z: duplicate, concurrent, browser, and API retries — existing request-key idempotency is insufficient across different keys; implementation prerequisite remains.
- E: existing active request — current aggregate reservation permits multiple; one-active reissue rule required.
- F/G/H: expired, cancelled, completed history — should permit a new request subject to current balance.
- I: fully paid — creation should fail.
- J: void/cancelled Invoice — creation should fail.
- K/L: Credit Note before/after creation — current Invoice balance mismatch is the blocker.
- M/N: Payment or stale amount — amount must be re-read transactionally and old request must remain immutable.
- O/P/Q: partial, exact, and overpayment — PAY-ATOMIC supports the financial result.
- R/S: late and second genuine Payments — preserve canonical Payments and Customer Advance; never rebind historical requests.
- T/U/V/W: provider retry, mismatch, expiry, cancellation — existing provider-intent protections remain applicable.

## Architectural blocker

The smallest prerequisite is a canonical credit-adjusted Invoice receivable/outstanding authority usable by Store PaymentRequest creation and reissue. It must reconcile the existing Invoice/payment/allocation state with posted Credit Notes, refunds, reversals, and other approved receivable effects without making the reporting layer a new ledger authority.

Only after that authority is defined should PAY-REQ-03A implement one-active-request reissue and deterministic idempotency.

## Selected next package

Select a small prerequisite package first, such as:

**ACCT-AR-OUTSTANDING-01 — Canonical Credit-Adjusted Invoice Outstanding Authority**

Then rerun the PAY-REQ-03 readiness gate. PAY-REQ-03A should not yet be implemented.

## Allowed implementation boundary after prerequisite

The eventual PAY-REQ-03A boundary should be limited to PaymentRequest Store/API authority, provider-intent reissue integration, focused tests, and a completion report. It must reuse PAY-ATOMIC and existing Invoice/Accounting authorities.

## Forbidden scope

No implementation occurred here. The next package must not include Pay Now UI, QR, UPI, email/SMS/WhatsApp, settlement, Banking reconciliation, gateway fees/GST, Mobile, Android, Eazy, Expense, Quotation, or Invoice replacement.

## Verification

- Payment/Allocation/Customer Advance/Provider/PaymentRequest/PAY-ATOMIC subset: **64/64 passed**.
- Invoice/Credit Note/API suite: **170/170 passed**.
- `npm run lint`: passed.
- `npm run build`: passed.
- `npm run db:verify-reports`: passed.
- `git diff --check`: passed.
- Live Razorpay: **UNVERIFIED — ENVIRONMENTAL**.
- Live multi-process PostgreSQL: **UNVERIFIED — ENVIRONMENTAL**.

The tests pass because they do not currently assert that PaymentRequest creation reflects posted Credit Note A/R reduction. The direct reproduction confirms the authority mismatch and is the reason for the stop condition.

## Final verdict

**PHASE 3C.30 — READINESS BLOCKED — CREDIT-ADJUSTED OUTSTANDING AUTHORITY REQUIRED**
