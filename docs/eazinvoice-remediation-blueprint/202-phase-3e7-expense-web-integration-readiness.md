# Phase 3E.7 — Expense Web Integration Readiness Assessment

## Baseline

- Branch: `main`
- `HEAD == origin/main == 9a8c5ec440b4eb949d4cf943e09da47aca02b198`
- Staging index: empty.
- Read-only assessment only; no source changes, staging, commit, push, deployment, or database writes.

## Existing Web architecture and Purchases ownership

Purchases currently owns the shared dashboard Purchases/Payables surface, Vendor Bills, Vendors, and PO/WO navigation. Vendor Bill detail is a dedicated page with backend-authoritative loading, workspace snapshots, payment history, and guarded actions. The smallest consistent Expense location is a new Expenses entry under Purchases, alongside Vendor Bills, without creating a second Accounting or Banking navigation tree.

Existing reusable patterns include `dashboard.html`/`dashboard.js` Purchases sections, `vendor-bill.html`/`vendor-bill.js` detail and workspace-context handling, shared `apiClient`, `selectedWorkspaceOptions()`, `workspaceCanWriteRecords()`, form status components, management cards, account selectors sourced from Banking/Accounting data, and the existing loading/error/empty-state conventions.

## Committed Expense API contract

The client and server already expose:

- `GET /expenses` → workspace-scoped array of persisted Expense records.
- `POST /expenses` → atomic Expense plus journal result.
- `GET /expenses/:id` → one workspace-scoped Expense or 404.
- `POST /expenses/:id/reverse` → controlled reversal result or 404/error.

Create requires `businessId`, `bankAccountId`, `expenseDate`, `payeeName`, `description`, positive `amount`, matching business `currency`, `expenseAccountCode` or ID, and a business-scoped `idempotencyKey`. The backend enforces authorization, accounting period, zero tax, eligible bank/cash account, account ownership, and cash sufficiency.

Reversal requires a stable `idempotencyKey` and a meaningful `reason`; optional date input remains subject to accounting-period validation. Responses expose Expense identity, status, amount/currency, dates, payee/description, selected account IDs/codes, journal and financial-event references, creator/timestamps, and reversal linkage.

The list contract currently has no server-side filtering, pagination, sorting, or dedicated Expense search endpoint. The first Web package must not pretend those capabilities exist; simple client-side filtering may be used only over the loaded workspace-scoped collection.

## Readiness by surface

### Expense list and navigation — ready with Web integration

Add a Purchases-owned Expenses route/section using `apiClient.listExpenses` and the active workspace options. Display supported reference/ID, date, payee, description, expense account code, funding account, amount, currency, status, and reversal state. Provide empty, loading, and safe error states. Date/status/search filtering is client-side unless a later backend contract adds server-side support.

### Create form — ready with Web integration

Use backend-sourced bank/cash accounts from `listBankAccounts` and account metadata from the existing Accounting summary/chart authority. Do not show clearing account 1110 or ineligible accounts as selectable funding accounts. Expense category selection must be restricted to eligible debit-normal Expense accounts; the backend remains final authority. Currency is displayed/read-only from business context, tax is visibly zero-tax MVP, and payee/description/date/amount are user inputs.

Generate a secure per-submission idempotency key, disable duplicate submission, preserve entered values after rejection, and show backend validation—including insufficient cash—without calculating or approving cash in the browser. No cash-balance display endpoint currently exists; do not invent one.

### Detail and reversal — ready with Web integration

Use a dedicated read-only detail view modeled on Vendor Bill detail. Load by Expense ID with workspace context and reject stale or cross-business responses. Display only backend fields and journal/reversal audit references. Posted Expense fields remain immutable.

Show reversal only when the workspace has write-record authority and the Expense is not already reversed. Require a confirmation and nonblank reason, generate a separate reversal idempotency key, preserve the workspace snapshot, and surface backend errors such as reconciled-transaction rejection or closed-period rejection. After success, render a read-only reversed state; no client-side journal or balance mutation is permitted.

## Authorization, tenancy, and retry behavior

The Web should mirror the existing workspace patterns for owner/admin/accountant write access and viewer read access, but backend authorization remains authoritative. Every read/write must include the active `workspaceOwnerUserId` and `businessId`; a workspace switch during an in-flight request must invalidate the response/action.

Retrying the same create attempt must reuse its idempotency key and payload. A changed payload requires a new attempt. Reversal retries follow the same rule. Unknown network outcomes must not automatically generate a new key or duplicate Expense.

## Backend gaps and exclusions

No blocker prevents the basic Web integration. The backend does not currently provide server-side Expense filters, pagination, sorting, a dedicated expense-account selector endpoint, or an informational cash-balance endpoint. The first implementation should reuse existing authorities and keep account filtering conservative; if the existing Accounting summary cannot safely supply eligible Expense accounts, the form must fail closed rather than invent a list.

Explicitly deferred: GST/tax, FX, A/P or Vendor Bill settlement, reimbursements, recurring Expenses, approvals, attachments, new accounting calculations, Banking redesign, and any Web-side ledger authority.

## Proposed implementation sequence

1. **3E.8A — Expense list and Purchases navigation:** add the Purchases-owned route/section, workspace-scoped list loading, supported client-side filters, and tests.
2. **3E.8B — Expense creation form:** add backend-sourced account selectors, secure idempotency, validation/error retention, and tests.
3. **3E.8C — Expense detail and reversal:** add read-only detail, guarded reversal workflow, stale-context protection, and tests.
4. **3E.9 — Independent Expense Web acceptance:** adversarial review of workspace isolation, backend authority, retries, cash errors, reversal restrictions, and no financial mutation in the browser.

Candidate files should be selected after each implementation review, likely centered on `apps/web/dashboard.html`, `apps/web/dashboard.js`, a new `apps/web/expense.html`/`expense.js` detail surface if needed, shared client only if an existing contract adapter is insufficient, and dedicated Web tests. No file is approved for commit by this readiness report.

## Open runtime gates

Live PostgreSQL persistence, multi-process cash concurrency, advisory-lock runtime behavior, isolated database testing, HTTP runtime restrictions, tenant/role runtime validation, and Render deployment acceptance remain open. Web integration does not close these gates.

## Final verdict

**READY FOR EXPENSE WEB IMPLEMENTATION**

The accepted backend provides sufficient authority for a narrow Purchases-owned Expense Web workflow. Implementation must remain a presentation/integration layer and must not create a second financial authority.
