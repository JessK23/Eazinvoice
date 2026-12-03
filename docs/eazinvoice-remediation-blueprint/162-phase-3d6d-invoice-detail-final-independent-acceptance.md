# Phase 3D.6D — Final Independent Invoice Detail and Lifecycle Acceptance

## Final verdict

**CORRECTION REQUIRED**

The allocation/payment/Payment Request presentation corrections and the explicit stale-workspace fail-closed check are present. The candidate is not ready to commit because asynchronous context safety and lifecycle-action context propagation are not independently established.

## Baseline and candidate boundary

- Branch: `main`
- `HEAD`: `134ac8c57149b450e1602d3aacec9d0e655b02a1`
- `origin/main`: `134ac8c57149b450e1602d3aacec9d0e655b02a1`
- Staging index: empty
- No commit, push, or deployment performed

Candidate implementation files inspected:

- `apps/web/dashboard.js`
- `apps/web/invoice.html`
- `tests/invoice-detail-web.test.js`

Implementation reports associated with the candidate are Reports 157, 159, and 161. Reports 158, 160, and this acceptance Report 162 are acceptance artifacts and are excluded from the eventual implementation commit.

The existing Android modification and unrelated workspace artifacts were preserved.

## Report 158 finding resolution

The four original presentation findings are structurally resolved:

- allocation identity, amount, currency, and dates are rendered from returned allocation records;
- payment records are classified from persisted status rather than treated uniformly as settled;
- Payment Requests expose lifecycle state and remain distinct from Payments;
- detail reads use the selected `workspaceOwnerUserId` and `businessId` query context.

No browser-side accounting calculation or financial mutation was added.

## Report 160 finding resolution

The explicit stored workspace selection is now validated against `/business/workspaces`. A missing or stale selection sets the detail context to unavailable and prevents the Invoice, Payment, Allocation, and Payment Request detail reads. The old team/first-workspace fallback is not used after an explicit selection mismatch. Workspace-membership lookup failure also fails closed.

This closes the specific Report 160 fallback defect.

## Material acceptance findings

### 1. Stale asynchronous responses are not guarded — FAIL

`loadInvoiceDetail()` starts an Invoice request and then related requests, but the page has no `AbortController`, request-generation token, workspace-context snapshot comparison, or equivalent stale-response guard. The function writes directly to the current detail DOM after each awaited operation.

Therefore, if the active workspace changes or membership context is refreshed while a slow request from the previous context is pending, the earlier response can still populate the current page. The source contains no existing cancellation or stale-response mechanism that makes this safe, and the current tests are source assertions rather than an executable race test.

This is a material financial-context defect under the 3D.6D acceptance criteria. The correction must add the smallest Web-only cancellation or generation/context validation guard available in the application architecture and cover a slow old-context response arriving after a context change.

### 2. Lifecycle mutations do not carry the validated workspace context — FAIL

The detail reads use `detailScopedPath(...)`, but Finalize, Archive, and Restore call:

```js
api(`/invoices/${encodeURIComponent(invoice.id)}/finalize`, ...)
api(`/invoices/${encodeURIComponent(invoice.id)}/archive`, ...)
api(`/invoices/${encodeURIComponent(invoice.id)}/restore`, ...)
```

These action requests do not include the validated `workspaceOwnerUserId` and `businessId` context, and the action handlers do not capture or revalidate the context before mutation. Backend authorization remains the final authority, but the Web surface has not demonstrated that an action cannot be issued after the displayed context becomes stale or changes.

The correction should preserve the existing backend lifecycle routes while using the established context mechanism and refusing the action when the detail context is no longer valid. It must not add a new financial authority or change backend lifecycle semantics.

## Financial presentation and authority

Passed by static inspection:

- Invoice amount, currency, tax, discount, paid, outstanding, and credit fields are displayed from the Invoice response;
- allocation amounts are displayed from allocation records rather than derived from counts or Invoice totals;
- payment states distinguish captured/verified, pending, failed, and unknown;
- Payment Requests expose identity, amount, currency, and lifecycle state without being represented as Payments;
- the page introduces no Payment, Allocation, Payment Request, journal, or accounting mutation.

Payment amounts are not added into Invoice totals by the browser, and Customer Advance remains distinct from Invoice allocation presentation.

## Lifecycle and routing

The existing Finalize, Archive, and Restore routes remain the only displayed lifecycle actions. Draft editing links and the canonical route remain intact:

`invoice.html?invoice=<id>&view=detail`

Static routing and action-source inspection found no new lifecycle transition or direct accounting call. Browser refresh, back/forward, responsive behavior, accessibility, and live context switching were not exercised.

## Tenant, authorization, and rendering safety

Backend-controlled values rendered into detail markup are escaped. Missing, malformed, unauthorized, and unavailable read responses have safe display states. The explicit workspace fallback is closed. The two failures above mean cross-business safety during in-flight context changes and lifecycle actions is not yet proven.

## Independent test results

Command:

`node --test tests/invoice-detail-web.test.js tests/web-navigation-ownership.test.js tests/vendor-bill-web-exposure.test.js tests/action-contract.test.js tests/payment-allocation.test.js tests/payment-atomic.test.js tests/payment-request.test.js tests/auth-signup-security.test.js`

Result:

- **81 total**
- **76 passed**
- **5 blocked by execution environment**
- **0 application assertion failures established**
- **0 skipped**

The five blocked tests were four authentication HTTP tests and one Payment Request HTTP test. Each failed before application assertions with `connect EACCES 127.0.0.1:<ephemeral-port>` under the restricted Windows runner. No sandbox setting was changed and these are not counted as passes.

The focused Invoice/Web/action, Payment, Allocation, PaymentRequest model, and atomic-payment tests that executed passed. They do not establish browser-level asynchronous race safety.

## Quality checks

- `npm run lint`: **passed**
- `npm run build`: **passed**
- `git diff --check`: **passed**; only existing LF/CRLF warnings were reported
- Live browser/responsive/accessibility verification: **outstanding**
- PostgreSQL persistence/reload and multi-process concurrency: **outstanding**
- Render deployment/production verification: **outstanding**

## Required correction boundary

Keep the correction Web-only and limited to:

1. a stale-response guard or request cancellation/context-generation check for Invoice detail reads;
2. lifecycle action context capture/revalidation and established workspace scoping, without changing backend authorities;
3. executable tests for old-context responses arriving after context change and actions attempted after context invalidation.

Do not reopen Phase 3C, change accounting, add backend routes, alter authentication, modify PostgreSQL, or implement the next Purchase Order/Vendor Bill package.

## Approved commit files

**None.** The Invoice candidate remains unapproved until the two material context-safety findings are corrected and independently re-accepted.
