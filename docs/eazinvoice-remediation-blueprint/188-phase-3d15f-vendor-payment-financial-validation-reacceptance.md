# Phase 3D.15F — Independent Vendor Payment Financial Validation Re-Acceptance

## Baseline

- Branch: `main`
- `HEAD == origin/main == 13acdbb3a418f76fb79c6a5ef1bf5b6d06dcb514`
- Staging index: empty
- No commit, push, or deployment performed.

## Original defect reproduction

The original INR Vendor Bill plus `currency: "USD"`, `mode: "bogus"` request was independently challenged against the corrected backend. It is rejected before payment insertion with `paymentOutcome: "not_recorded"`. No Payment row, vendor-payment journal, or payable balance mutation is created.

Separate USD currency and bogus-mode cases, malformed mode types, and both-invalid cases were also rejected. Cross-business access was blocked by the API workspace visibility boundary; the HTTP endpoint converts the resulting missing visibility to `404/not_recorded`.

## Currency authority

The persisted Vendor Bill currency is used as the authority. Submitted currency is normalized and must match it exactly as a three-letter code. No client-supplied bill currency, FX conversion, or silent USD-to-INR substitution is used. Missing/null/empty currency follows the established default-to-bill-currency behavior.

## Payment-mode authority

Existing Web/mobile contracts were inspected. Supported values and aliases are `bank`, `bank_transfer`, `upi`, `cash`, `card`, `cheque`, `other`, and `manual`. Known casing/spacing aliases normalize to canonical lower-case values; unknown, malformed, numeric, object, array, and unsupported values are rejected. Missing/null/blank mode retains the existing `manual` default.

## Validation order and non-mutation

Currency and mode validation occur after workspace/business visibility and lifecycle checks but before idempotency lookup, payment insertion, payable refresh, accounting posting, or persistence. Independent tests confirmed rejected currency/mode requests leave no Payment and no vendor-payment journal. Cross-business visibility is rejected before the store mutation boundary.

## Outcome, idempotency, and Web behavior

Proven pre-recording failures use `paymentOutcome: "not_recorded"`; persistence and post-mutation failures remain `unknown`. The Web page releases only an explicitly matching `not_recorded` attempt and retains keys for ambiguity or network failure. Existing UUID-per-intent, payload binding, same-key retry, double-submit protection, payment history filtering, and successful refresh behavior remain intact.

## Cross-module review

The accepted changes do not alter Invoice, Payment Allocation, PaymentRequest, PO/WO, Banking, settlement, or accounting formulas. Shared `ApiRequestError` status/payload/path preservation remains compatible with existing consumers. No unsupported PO/WO payment action was introduced.

## Verification

- Focused financial/Web/allocation tests: **34 passed, 0 failed**
- Full elevated suite: **551 total, 549 passed, 0 failed, 2 skipped**
- Lint: **passed**
- Build: **passed**
- Syntax checks: **passed**
- `git diff --check`: **passed**
- PostgreSQL persistence/reload and multi-process concurrency: **outstanding**
- Browser/responsive validation: **outstanding**
- Render deployment: **not performed**

## Exact approved commit candidate

The cumulative implementation boundary is:

- `apps/web/dashboard.js`
- `apps/web/vendor-bill.html`
- `apps/web/vendor-bill.js`
- `apps/api/src/client.js`
- `apps/api/src/server.js`
- `apps/api/src/store.js`
- `tests/vendor-bill-detail-web.test.js`
- `tests/vendor-bill-payment-outcome.test.js`
- `docs/eazinvoice-remediation-blueprint/179-phase-3d14-vendor-bill-detail-payable-lifecycle-implementation.md`
- `docs/eazinvoice-remediation-blueprint/181-phase-3d15a-vendor-bill-payment-history-idempotency-correction.md`
- `docs/eazinvoice-remediation-blueprint/184-phase-3d15c1-payment-error-contract-preservation.md`
- `docs/eazinvoice-remediation-blueprint/185-phase-3d15c2-payment-outcome-contract-enhancement.md`
- `docs/eazinvoice-remediation-blueprint/187-phase-3d15e-vendor-payment-currency-mode-validation.md`

Reports 178, 180, 182, 183, 186, and this Report 188 are acceptance/readiness artifacts and are excluded. Android and unrelated worktree artifacts are excluded.

## Verdict

**READY TO COMMIT**
