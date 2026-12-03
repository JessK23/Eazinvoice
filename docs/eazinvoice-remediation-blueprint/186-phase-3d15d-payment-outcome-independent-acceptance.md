# Phase 3D.15D — Independent Payment Outcome Contract and Vendor Bill Lifecycle Acceptance

## Baseline

- Branch: `main`
- `HEAD == origin/main == 13acdbb3a418f76fb79c6a5ef1bf5b6d06dcb514`
- Staging index: empty
- No commit, push, or deployment performed.

## Candidate inventory

The uncommitted candidate contains the Vendor Bill implementation and corrections, shared client error preservation, backend outcome-contract changes, focused tests, Reports 179, 181, 184, and 185, plus unrelated pre-existing worktree artifacts. Android and unrelated changes were not modified by this gate.

## Backend transaction and outcome audit

The outcome boundary is structurally coherent:

- validation, lifecycle, business mismatch, invalid amount, overpayment, and pre-recording accounting-period rejection paths carry `paymentOutcome: "not_recorded"`;
- missing Vendor Bills return `not_recorded`;
- exceptions after payment insertion or during persistence are not marked `not_recorded`;
- the server maps unclassified exceptions to `paymentOutcome: "unknown"`;
- successful `201` responses and existing idempotency replay responses remain unchanged.

The reviewed code does not infer `not_recorded` from HTTP status, message text, exception type, response transmission, or database connection failure.

## Shared client and Web lifecycle

`ApiRequestError` preserves status, payload, and path while remaining compatible with ordinary `Error` consumers. The Vendor Bill page releases an attempt only when the payload explicitly contains `paymentOutcome: "not_recorded"`; generic errors, malformed payloads, network failures, and `unknown` retain the original key and payload.

Payment history remains scoped by persisted `vendorBillId` and business identity. Workspace checks, stale-response guards, double-submit protection, UUID-per-intent behavior, and same-key retry behavior remain present.

## Acceptance defect

The backend still accepts an invalid financial payment payload:

- an INR Vendor Bill accepted a payment with `currency: "USD"`;
- the same request accepted an arbitrary `mode: "bogus"`.

This was independently reproduced against the in-memory authoritative API. `recordVendorBillPayment()` currently copies `input.currency` and `input.mode` without validating them against the Vendor Bill currency and the supported payment-mode contract.

This violates the required negative financial acceptance checks. It can create a payment and accounting posting whose currency or payment method is not authorized by the Vendor Bill, so the candidate cannot be approved for commit. The issue is separate from the new outcome classification and should be corrected surgically before re-acceptance.

## Test evidence

- Outcome/Web focused tests: **13 passed, 0 failed**
- Full elevated suite: **549 total, 547 passed, 0 failed, 2 skipped**
- Lint: **passed**
- Build: **passed**
- Syntax checks: **passed**
- `git diff --check`: **passed**
- PostgreSQL persistence/reload and multi-process concurrency: **outstanding**
- Browser/responsive verification: **outstanding**
- Render production validation: **not performed**

The passing suite does not close the independently reproduced currency/mode authority defect.

## Approved commit boundary

**NOT APPROVED.** No files are approved for staging or commit until the invalid currency/payment-mode contract is corrected and independently re-accepted. Report 186 is an acceptance artifact and must remain excluded from any later implementation commit unless explicitly approved.

## Verdict

**CORRECTION REQUIRED — INVALID VENDOR BILL PAYMENT CURRENCY/MODE ACCEPTED**
