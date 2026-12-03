# Phase 3E.9 — Independent Expense Web Acceptance

## Baseline

- Branch: `main`
- `HEAD`: `9a8c5ec440b4eb949d4cf943e09da47aca02b198`
- `origin/main`: `9a8c5ec440b4eb949d4cf943e09da47aca02b198`
- Staging index: empty
- No source, test, commit, push or deployment action was performed during this acceptance.

The existing Android modification and unrelated untracked artifacts were preserved.

## Cumulative Web inventory

| Path | Classification | Origin / purpose | Proposed commit inclusion |
|---|---|---|---|
| `apps/web/dashboard.html` | A/C | Purchases-owned Expense navigation, list and creation surface | Include |
| `apps/web/dashboard.js` | A/C | Backend-authoritative Expense list, account loading and creation workflow | Include |
| `apps/web/expense.html` | A | Expense detail and controlled-reversal presentation | Include |
| `apps/web/expense.js` | A | Detail loading, workspace checks and reversal interaction | Include |
| `tests/expense-web-list.test.js` | B | List/navigation regressions | Include |
| `tests/expense-web-create.test.js` | B | Creation and authority-boundary regressions | Include |
| `tests/expense-detail-web.test.js` | B | Detail/reversal regressions | Include |
| `tests/accounting-ownership.test.js` | C | Shared ownership regression for Purchases/Expense placement | Include |
| `tests/vendor-bill-web-exposure.test.js` | C | Shared Purchases non-regression coverage | Include |
| `docs/eazinvoice-remediation-blueprint/203-phase-3e8a-expense-web-list-navigation.md` | E | Implementation report | Include |
| `docs/eazinvoice-remediation-blueprint/204-phase-3e8b-expense-create-form.md` | E | Implementation report | Include |
| `docs/eazinvoice-remediation-blueprint/205-phase-3e8c-expense-detail-reversal.md` | E | Implementation report | Include |

Report 206 is the independent acceptance artifact and remains excluded. No unrelated source path was identified in the candidate manifest.

## Acceptance findings

### Complete user journey

Purchases → Expenses → list → create → detail → controlled reversal is wired through the existing dashboard and dedicated detail route. The Web layer does not add ledger, balance, payment, tax, approval, attachment or other deferred authority.

### List and creation

The list uses `listExpenses` with the selected workspace owner and business identifiers, protects against stale workspace responses, provides loading/empty/error/retry states, renders persisted fields, and links to detail. It does not claim unsupported server-side filtering, sorting or pagination.

Creation uses the existing `createExpense` endpoint. Payee, description, date, positive amount, currency, eligible expense account and eligible bank/cash account are validated for request construction; cash sufficiency, accounting period, authorization, idempotency and journal posting remain backend decisions. Account eligibility is based on persisted account type/status/normal-balance fields, not display labels. Clearing account `1110` is excluded from funding choices.

Rejected creation leaves the form state available for correction and does not show success. Confirmed success clears the intent and refreshes the list.

### Detail and reversal

The detail page calls the existing `GET /expenses/:id` authority and displays only returned Expense fields. Posted Expenses have no edit or delete action. Journal and financial-event references, lifecycle state and supported audit fields are displayed without fabricating missing reversal metadata.

Reversal calls only the existing `POST /expenses/:id/reverse` authority. It requires current write permission, a non-empty reason, explicit confirmation and a secure stable idempotency key for the same reason/workspace intent. Double submission is blocked; an uncertain error preserves the key and does not silently create a new intent. A changed reason receives a new key. The backend remains authoritative for reconciliation, accounting-period, authorization, already-reversed and cross-business rejection.

### Workspace, authorization and non-regression

List, account authorities, creation and detail use the selected workspace context. Stale list/authority responses are ignored. Detail and reversal re-check the current workspace before mutation and fail closed on owner/business mismatch. Unauthorized workspaces receive view-only behavior; hidden controls are supplemental and the backend remains the security boundary.

The shared changes preserve existing Vendor Bill, Invoice, PO/WO and Banking ownership. Focused regressions found no new Purchases behavior failure.

## Verification results

- Focused cumulative Expense/accounting/Purchases suite: **45 passed, 0 failed, 0 skipped**.
- Web-labeled regression set: **119 passed, 0 failed, 0 skipped**.
- Syntax: **passed**.
- Lint: **passed**.
- Build: **passed**.
- `git diff --check`: **passed**.
- Full suite: **572 tests; 504 passed, 66 failed, 2 skipped**.

The current 66 failures are outside the Expense/Purchases Web candidate and are in previously known readiness/PDF, authentication/KYC, subscription/admin, workspace/security, provider/payment and runtime areas. The reported phase progression also remained 66 failures from 3E.8A through 3E.8C. The repository does not contain a machine-readable prior failure snapshot for a complete test-identity diff, so this is recorded as evidence-limited classification rather than a claim that the entire full suite is clean. No current failure names identify the Expense or Purchases candidate as the failing area.

## Open runtime gates

These are separate from source-level Web acceptance and remain open:

- Live PostgreSQL persistence/reload.
- Multi-process Expense cash-concurrency and advisory-lock behavior.
- Isolated database/test-role verification.
- Browser/responsive verification.
- Render production deployment and smoke testing.

No deployment is authorized by this acceptance.

## Verdict

**READY FOR CONTROLLED WEB COMMIT — RUNTIME GATES OPEN**

The cumulative Expense Web MVP is accepted at source and regression level. A later commit procedure should stage only the 12-file manifest above, after independently rechecking the exact working-tree boundary. Report 206 must remain excluded from that commit unless a later instruction explicitly approves it.
