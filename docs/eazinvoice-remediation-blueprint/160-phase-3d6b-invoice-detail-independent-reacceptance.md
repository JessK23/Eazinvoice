# Phase 3D.6B — Independent Invoice Detail and Lifecycle Re-Acceptance

**Package:** 3D-WEB-02A  
**Baseline:** `134ac8c57149b450e1602d3aacec9d0e655b02a1`  
**Branch:** `main`  
**Mode:** Read-only adversarial re-acceptance

## Final verdict

**CORRECTION REQUIRED**

Three of the four Report 158 corrections are structurally closed. The remaining context correction is not safe enough for commit: when the stored workspace owner is missing or no longer present in `/business/workspaces`, the detail page selects a team workspace or first available workspace. That is a cross-business fallback and violates the required fail-closed rule.

The correction is narrow and remains Web-only. Do not reopen Invoice, Payment, Allocation, Payment Request, Accounting, or backend authority.

## Baseline and candidate boundary

Verified:

- branch `main`;
- `HEAD == origin/main == 134ac8c57149b450e1602d3aacec9d0e655b02a1`;
- staging index empty;
- candidate application files are `apps/web/dashboard.js`, `apps/web/invoice.html`, and `tests/invoice-detail-web.test.js`;
- Reports 157 and 159 are present as implementation/correction evidence;
- Reports 158 and 160 are acceptance artifacts and are not approved implementation files;
- no backend, Accounting, authentication, database, Android, or Render file was changed by this candidate.

Nothing was staged, committed, pushed, or deployed.

## Four correction verdicts

### A. Allocation amounts — PASS

Each returned allocation is rendered with backend-provided identity, amount, currency, payment reference, and date where available. The page does not infer allocation amounts from Invoice totals or payment counts, and no duplicate allocation calculation was introduced.

### B. Payment classification — PASS

Linked payments are classified from persisted status fields as captured/verified, pending/in progress, failed/rejected, or unverified/unknown. Non-captured records are not presented as settled receipts, and the page does not recalculate Invoice paid or outstanding amounts.

### C. Payment Request lifecycle — PASS

Each returned Payment Request is rendered with identity, amount, currency, date, and lifecycle classification. Pending, completed, failed/recovery-required, expired/cancelled, and unknown states remain distinct from Payments. No Payment Request is treated as captured money.

### D. Business/workspace context — **FAIL**

The page correctly loads `/business/workspaces` and uses the existing `eazinvoice_business_workspace_owner` selection. It propagates `workspaceOwnerUserId` and `businessId` to Invoice, payment, allocation, and Payment Request reads when the selected workspace resolves.

The defect is the resolution fallback:

```js
availableWorkspaces.find(selectedOwner)
  || availableWorkspaces.find(teamWorkspace)
  || availableWorkspaces[0]
```

If a stored selection is stale, malformed, revoked, or mismatched, the page can silently display another workspace. The detail route must fail closed instead. A fallback to the current user is only safe when there is no explicit workspace selection and the established owned-workspace fallback applies; it is not safe after an explicit selection fails to resolve.

## Full Invoice detail review

The canonical route remains:

`/apps/web/invoice.html?invoice=<id>&view=detail`

The detail view displays backend-returned Invoice number, customer, dates, currency, line items, subtotal, discount, tax, total, lifecycle status, payment status, paid amount, outstanding amount, and credit-adjustment fields. Optional missing values render as unavailable rather than being invented.

## Financial authority and semantics

The view remains read-only with respect to financial records. It does not create Payments, Allocations, Payment Requests, journals, or accounting effects. Existing finalize/archive/restore calls remain the only lifecycle mutations exposed.

The view uses existing read authorities for payments, allocations, and Payment Requests. The identified context fallback must be removed before commit so those reads cannot be made under the wrong active workspace.

## Lifecycle safety

| Invoice state | Accepted behavior |
|---|---|
| Draft | Edit Draft and Finalize Invoice use existing routes. |
| Finalized/issued | Read-only detail with supported Archive action. |
| Archived | Read-only detail with supported Restore action. |
| API rejection/stale state | Error state; no false success path found. |

No new lifecycle transition, direct journal mutation, browser-side finalization, or payment mutation was found.

## Routing compatibility

- list-to-detail links use `view=detail` for non-drafts;
- draft links retain the editor route;
- existing create flow remains unchanged;
- Sales ownership from 3D-WEB-01 remains intact;
- direct detail route and refresh behavior are statically compatible.

Actual browser back/forward, refresh, responsive, and accessibility behavior was not exercised.

## Error, security, and rendering review

Backend-controlled values inserted into new detail markup are escaped. Missing Invoice, API failure, missing optional fields, missing related records, and malformed auxiliary reads have safe fallback messages. No credentials or new authority were exposed.

The workspace fallback is a material context-safety issue because hidden UI controls cannot substitute for authorization and a user could see a valid Invoice from the wrong selected workspace after stale selection state.

## Independent test results

Command:

`node --test tests/invoice-detail-web.test.js tests/web-navigation-ownership.test.js tests/vendor-bill-web-exposure.test.js tests/action-contract.test.js tests/payment-allocation.test.js tests/payment-atomic.test.js tests/payment-request.test.js tests/auth-signup-security.test.js`

Result:

- **80 total**
- **75 passed**
- **5 blocked by execution environment**
- **0 application assertion failures established**
- **0 skipped**

The five blocked tests were the four authentication HTTP tests and one Payment Request HTTP test. Each failed before application assertions with `connect EACCES 127.0.0.1:<ephemeral-port>` under the restricted Windows runner. They were not counted as passes and no sandbox policy was changed.

The focused Invoice/Web/navigation/payment-model assertions executed successfully; the context fallback defect was found by independent source tracing rather than by trusting those tests.

## Quality checks

- `npm run lint`: **passed**
- `npm run build`: **passed**
- `git diff --check`: **passed**
- LF-to-CRLF messages: warnings only

## Required surgical correction

Change only the Invoice detail workspace resolution so that:

1. an explicit stored workspace owner that is missing from the current workspace list causes a clear error and no Invoice-related request;
2. no team/first-workspace fallback occurs after an explicit selection mismatch;
3. the existing owned-workspace fallback remains only for the no-selection case if it is part of the established application contract;
4. focused tests cover stale selection, revoked selection, missing context, and valid team context.

Do not change backend contracts, add tenant identifiers, or alter financial authority.

## Open runtime gates

Still outstanding:

- browser deep-link, refresh, back/forward, responsive, keyboard, and accessibility verification;
- PostgreSQL persistence/reload and multi-process concurrency;
- isolated PostgreSQL test-role verification;
- Render deployment and production workflow verification.

## Approved commit boundary

**None.** The Invoice candidate is not approved for commit until the workspace fallback correction is implemented and independently re-accepted.
