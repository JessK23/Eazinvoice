# Phase 3D.15 — Independent Vendor Bill Detail and Payable Lifecycle Acceptance

## Baseline

- Branch: `main`
- `HEAD`: `13acdbb3a418f76fb79c6a5ef1bf5b6d06dcb514`
- `origin/main`: `13acdbb3a418f76fb79c6a5ef1bf5b6d06dcb514`
- Candidate remained unstaged and uncommitted.

## Review result

**CORRECTION REQUIRED**

The existing backend Vendor Bill payment authority remains the source of truth and continues to enforce workspace, lifecycle, amount, accounting, and idempotency rules. The Web candidate, however, has two material integration defects.

### Finding 1 — Payment history is not authoritative in the detail view

`GET /vendor-bills/:id` returns the Vendor Bill record and does not include a `payments` collection. The new page renders `bill.payments` only, so a bill with existing payments can display “No payments recorded.” The page must load the existing scoped `/payments` authority and filter by the current `vendorBillId`, or use another already-supported authoritative payment read. It must not derive payment history from `paidAmount` alone.

### Finding 2 — The Web idempotency key blocks legitimate duplicate payments

The page generates `vendor-bill-web-${billId}-${paymentDate}-${amount}`. Two genuine payments for the same bill, amount, and date therefore reuse one idempotency key and the backend correctly treats the second request as a replay. The Web action needs a fresh event identity for each intentional submission while preserving retry stability for that submission (for example, a generated client event key held through the in-flight/retry lifecycle). It must not weaken backend idempotency or permit double submission from one action.

## Checks performed

- Candidate source and tests independently inspected.
- Focused Web/Vendor Bill regressions: **46 passed, 0 failed**.
- Full elevated regression previously completed: **542 total, 540 passed, 0 failed, 2 skipped**; the skips are existing live PostgreSQL concurrency checks.
- Lint, build, syntax, and diff checks passed.
- No implementation files were modified, staged, committed, pushed, or deployed during this acceptance.

## Required correction boundary

Correct only the Vendor Bill Web payment-history read and Web payment event-id generation. Preserve the existing backend payment/accounting authority, workspace validation, payable balance enforcement, and idempotent retry semantics. Then rerun independent acceptance over the complete Vendor Bill candidate.

## Verdict

**CORRECTION REQUIRED — DO NOT COMMIT 3D-WEB-02C**
