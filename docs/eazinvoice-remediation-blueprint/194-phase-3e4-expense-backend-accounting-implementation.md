# Phase 3E.4 — Expense Backend and Accounting Implementation

## Baseline

- Branch: `main`
- Baseline: `814ab49529cb60e9e2085bd46195c58741a44eab`
- No staging, commit, push, deployment, production database write, or Render change performed.
- Pre-existing Android and unrelated untracked worktree changes were preserved.

## Implemented boundary

Phase 3E.4 establishes the approved direct-paid, zero-tax Expense MVP through the existing backend authorities:

- Persistent `expenses` and `expenseReversals` state collections with PostgreSQL state normalization support.
- `POST /expenses`, `GET /expenses`, `GET /expenses/:id`, and `POST /expenses/:id/reverse` routes.
- Shared API client methods for create, list, detail, and reversal.
- Business/workspace authorization through the existing `writeRecords` role authority; only owner/admin/accountant roles can post or reverse.
- Mandatory payee and description, positive amount, business-currency matching, exact expense/accounting date, open-period validation, and zero-tax-only enforcement.
- Existing active actual bank/cash account validation; clearing account `1110` and cross-business ledger mappings are rejected.
- Existing accounting event and immutable journal primitives are used for:
  - Dr authorized expense account / Cr authorized bank or cash account.
  - Reversal: Dr bank or cash / Cr expense account.
- Business-scoped idempotency with payload binding and replay; conflicting reuse is rejected.
- Atomic rollback behavior for Expense, journal, and reversal mutations.
- Action-contract and boundary regression updates now recognize Expense as implemented while leaving Quotation unavailable and the Web dashboard surface unchanged.

Deferred by contract: A/P, Vendor Bill settlement, supplier credit, reimbursements, recurring expenses, approvals, FX, GST/Input tax credit, external transfers, statement import/reconciliation, and Web/Android Expense UI.

## Changed files

- `apps/api/src/accounting-service.js`
- `apps/api/src/action-contract.js`
- `apps/api/src/client.js`
- `apps/api/src/index.js`
- `apps/api/src/postgres-state.js`
- `apps/api/src/server.js`
- `apps/api/src/store.js`
- `tests/accounting-ownership.test.js`
- `tests/action-contract.test.js`
- `tests/banking-web-exposure.test.js`
- `tests/expense-accounting.test.js`
- `tests/general-ledger-web-exposure.test.js`

## Verification

- Focused Expense tests: **5 passed, 0 failed**.
- Relevant action/ownership/boundary regressions: **31 passed, 0 failed**.
- `npm run lint`: passed.
- `npm run build`: passed.
- `git diff --check`: passed.
- Broad `npm test`: 556 tests observed; 488 passed, 66 failed, 2 skipped. The failures are localhost HTTP tests failing before assertions with Windows/Codex `connect EACCES` on ephemeral `127.0.0.1` ports, consistent with the already documented environment restriction; no Expense assertion failure was observed.
- PostgreSQL state verification: **not verified**. `npm run db:verify-state` reached the configured `postgres://postgres:***@localhost:5432/eazinvoice` target but was blocked by `EACCES` for both `::1:5432` and `127.0.0.1:5432`.

## Financial boundary review

No parallel ledger, payment, accounting-period, bank-reconciliation, or reversal framework was introduced. Expense postings are balanced, immutable journal events linked to the Expense record. Failed validation or posting does not leave an Expense or journal in the in-memory authoritative state; PostgreSQL reload and multi-process concurrency remain live verification requirements.

## Verdict

**READY FOR INDEPENDENT BACKEND FINANCIAL ACCEPTANCE**

Independent acceptance must challenge authorization and tenant isolation, bank/cash versus clearing semantics, zero-tax rejection, idempotency under concurrent requests, closed-period rejection, atomic journal failure, reversal idempotency, persistence/reload, and the documented PostgreSQL/network limitation.
