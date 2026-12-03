# Phase 3D.15B — Independent Vendor Bill Payment Integration Re-Acceptance

## Baseline

- Branch: `main`
- `HEAD == origin/main == 13acdbb3a418f76fb79c6a5ef1bf5b6d06dcb514`
- Candidate remained unstaged and uncommitted.

## Acceptance result

**CORRECTION REQUIRED**

The two Report 180 defects are structurally closed:

- Vendor Bill history reads the existing scoped `/payments` authority and filters by persisted `vendorBillId` and business identity.
- A payment form gets a secure per-intent UUID key, blocks concurrent submission, binds the payload, and retains the key for ambiguous/network outcomes.

### Remaining defect — conclusive rejection cannot start a new intent

The catch path keeps `paymentAttemptKey` and `paymentPayload` for every error. That is correct for an ambiguous network/transport outcome, but an ordinary HTTP error returned by the existing client is a conclusive backend rejection. After such a rejection, the form still retains the old key and rejects changed payment details with “Start a new payment attempt,” but provides no way to start that new attempt without reloading the page.

Required behavior:

- Preserve the original key and payload for unknown/transport outcomes.
- For a definite backend rejection, clear the failed attempt identity and allow a new submission to generate a new secure key.
- Keep duplicate-submit protection and backend idempotency unchanged.

## Verification performed

- Focused Web/Vendor Bill regressions: **47 passed, 0 failed**.
- Full elevated regression: **543 total, 541 passed, 0 failed, 2 skipped**; two live PostgreSQL concurrency tests remain skipped.
- Lint, build, syntax, and `git diff --check`: passed.
- Backend and accounting files were unchanged by this package.

## Required correction boundary

Modify only the Vendor Bill Web payment-attempt rejection state and its focused tests/report. Preserve payment history loading, workspace checks, payable balance authority, existing payment endpoint, and all backend/accounting behavior. Then rerun independent acceptance over the complete Vendor Bill candidate.

## Verdict

**CORRECTION REQUIRED — DO NOT COMMIT 3D-WEB-02C**
