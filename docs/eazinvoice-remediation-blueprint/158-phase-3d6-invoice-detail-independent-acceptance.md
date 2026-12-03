# Phase 3D.6 — Independent Invoice Detail and Lifecycle Acceptance

**Package:** 3D-WEB-02A  
**Baseline:** `134ac8c57149b450e1602d3aacec9d0e655b02a1`  
**Branch:** `main`  
**Mode:** Read-only adversarial acceptance

## Final verdict

**CORRECTION REQUIRED**

The candidate preserves the existing Invoice backend and lifecycle authorities, and its basic deep-link/detail structure is sound. It is not ready to commit because the financial presentation is incomplete and can be semantically misleading:

1. allocation amounts are not displayed; only an allocation count is shown;
2. linked payments are rendered without filtering or clearly identifying their persisted status, so a non-captured/failed payment record could appear as an ordinary completed payment;
3. Payment Requests are represented only by a count and are not distinguished by lifecycle status from verified payments;
4. the detail reads for Invoice, payments, and related records do not explicitly propagate the active workspace/business query context used elsewhere by the Web application.

These are Web-surface corrections, not a redesign of Payment, Allocation, Accounting, or Invoice authority.

## Baseline and candidate boundary

Verified:

- branch `main`;
- `HEAD == origin/main == 134ac8c57149b450e1602d3aacec9d0e655b02a1`;
- staging index empty;
- no backend, Accounting, authentication, Android, database, or Render files in the candidate.

Candidate implementation files:

- `apps/web/dashboard.js`
- `apps/web/invoice.html`
- `tests/invoice-detail-web.test.js`
- `docs/eazinvoice-remediation-blueprint/157-phase-3d5-invoice-detail-lifecycle-implementation.md`

This acceptance report is not an approved commit file. No files were staged, committed, or pushed.

Pre-existing `android/app/build.gradle` changes and unrelated untracked reports/artifacts were preserved.

## Canonical route and navigation

The candidate establishes:

`/apps/web/invoice.html?invoice=<id>&view=detail`

Invoice list links use the detail mode for non-draft records. Draft records retain the existing editor URL behavior. This is compatible with the accepted Sales ownership from Phase 3D-WEB-01.

Static inspection found safe handling for missing/not-found/API-error states and no cross-record fallback. Browser refresh, back/forward behavior, and responsive runtime behavior were not exercised.

## Backend contract verification

The candidate reuses existing routes:

- `GET /invoices/:id`
- `GET /payments`
- `GET /payment-allocations?documentType=INVOICE&documentId=<id>`
- `GET /payment-requests?invoiceId=<id>`
- `POST /invoices/:id/finalize`
- `POST /invoices/:id/archive`
- `POST /invoices/:id/restore`

No new backend route or financial mutation was introduced. The existing server contracts were independently confirmed for Invoice detail and lifecycle actions.

## Financial authority findings

Invoice totals, subtotal, discount, tax, paid amount, outstanding fields, currency, status, dates, and credit-adjustment fields are read from the Invoice response rather than recalculated in the browser. This part passed static review.

However, the detail view currently uses the following weaker projections:

- payments are filtered by `invoiceId` in the browser but not by persisted payment status;
- allocations are reduced to a count and their amounts are not shown;
- Payment Requests are reduced to a count and their status/provider state is not shown.

The page therefore does not yet prove the required distinctions between:

`Payment Request → provider attempt → verified/captured Payment → Allocation → Invoice`

In particular, a failed or pending record must not look like a captured receipt, and an unapplied payment/advance must not look like an amount settled against the Invoice.

## Payment and Allocation semantics

The detail view makes no payment or allocation mutation and does not call `recordInvoicePayment`, `createPaymentAllocation`, or `createPaymentRequest`. That boundary passed.

The presentation is insufficient for acceptance because it does not display allocated amounts, payment status, allocation reversal state, or a clear captured-versus-noncaptured distinction. The correction must remain read-only and consume existing returned authority; it must not invent a browser-side allocation calculation.

## Payment Request semantics

The view reads Payment Requests for the Invoice, but currently only reports the number of records. It must distinguish at least the persisted lifecycle states relevant to customer collection—active, creating/created, completed, expired, cancelled, failed/recovery-required—without presenting a request as money received.

## Lifecycle action matrix

| State | Candidate behavior | Result |
|---|---|---|
| Draft | Edit Draft and Finalize Invoice | Existing backend action boundary preserved. |
| Finalized/issued | Read-only detail and Archive Invoice | No direct edit or journal mutation found. |
| Archived | Read-only detail and Restore Invoice | Existing backend action boundary preserved. |
| Rejected/stale/network failure | Error text; no false success path found | Passed statically. |

Repeated action, stale-state, and permission behavior remain dependent on the backend and browser runtime; no new idempotency bypass was found in the candidate.

## Tenant and authorization safety

The detail route uses the bearer-token-protected server lookup and does not fall back to another Invoice when the requested record is absent. Escaping is applied to backend-controlled values inserted into the detail markup.

Correction required: the detail fetches call `/invoices/:id`, `/payments`, `/payment-allocations`, and `/payment-requests` without explicitly carrying the active workspace/business query parameters used by the dashboard's workspace context. The correction must verify and preserve the active business/workspace context for every read, especially for shared-team users, and must not rely on hidden controls as authorization.

## Error and missing-data states

Static review found safe states for:

- loading;
- Invoice not found/API failure;
- missing line items;
- unavailable payment/allocation/Payment Request auxiliary reads;
- absent optional financial fields.

The payment/allocation semantic corrections above are still required so a successful auxiliary read cannot produce a misleading financial presentation.

## Security and rendering review

Backend-controlled values used in the new detail templates are escaped before insertion. No credentials, tokens, or new financial authority were introduced. The candidate uses ordinary buttons and links, which are keyboard-accessible in static markup.

Actual browser execution, focus behavior, responsive layout, screen-reader announcements, and refresh/back-forward behavior were not verified in this environment.

## Independent test results

Focused and related command:

`node --test tests/invoice-detail-web.test.js tests/web-navigation-ownership.test.js tests/vendor-bill-web-exposure.test.js tests/action-contract.test.js tests/payment-allocation.test.js tests/payment-atomic.test.js tests/payment-request.test.js tests/auth-signup-security.test.js`

Result:

- **78 total**
- **73 passed**
- **5 failed**
- **0 skipped**

The five failures were API-backed authentication/PaymentRequest tests whose temporary local servers could not be reached because the restricted Windows runner returned `connect EACCES 127.0.0.1`. They are environment verification limitations, not evidence of an Invoice-detail regression. The relevant Payment, Allocation, PaymentRequest model tests that executed passed.

The candidate's four focused detail tests passed, but they are primarily source/contract assertions and do not establish browser behavior or the missing semantic distinctions identified above.

## Quality checks

- `npm run lint`: **passed**
- `npm run build`: **passed**
- `git diff --check`: **passed**
- LF-to-CRLF messages: warnings only; no whitespace failure

## Required correction before acceptance

Keep the correction within the Web detail boundary:

1. display allocation records and amounts from the existing allocation authority, including reversed/active distinction where returned;
2. display linked payments with persisted status and include only captured/settled records in the completed-receipt presentation, while clearly labeling other provider/payment states if shown;
3. display Payment Requests by lifecycle state and keep them visually distinct from Payments;
4. propagate the selected business/workspace context consistently to all detail and related-record reads;
5. add adversarial tests for failed/pending Payment records, reversed allocations, multiple Payment Request states, allocation amounts, and shared-workspace context.

Do not add a backend endpoint, browser financial calculation, payment mutation, allocation mutation, or accounting change.

## Open runtime gates

Still outstanding:

- real browser deep-link, refresh, back/forward, keyboard, responsive, and accessibility verification;
- PostgreSQL persistence/reload and multi-process concurrency;
- isolated PostgreSQL test-role verification;
- Render deployment and production workflow verification.

## Approved commit files

**None.** The candidate is not approved for commit until the semantic correction is implemented and independently re-accepted.
