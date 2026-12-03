# PHASE 3E.13B — CONSOLIDATED EXPENSE IMPLEMENTATION

**Project:** EazInvoice  
**Package:** ACCT-EXPENSE-01  
**Baseline:** `fc5b196942249c61cb953f96f94195718a44b4f3`  
**Branch:** `main`  
**Mode:** Controlled source implementation; no staging, commit, push or deployment

## BASELINE

The expected branch and commit were confirmed:

```text
branch: main
HEAD: fc5b196942249c61cb953f96f94195718a44b4f3
origin/main: fc5b196942249c61cb953f96f94195718a44b4f3
staging index: empty
```

The working tree contained substantial pre-existing accounting, authentication-fixture, Android and remediation artifacts. They were preserved. No reset, restore, clean, stash, merge or rebase operation was used.

## REPORT 239 REQUIREMENTS

Report 239 required one bounded implementation package for:

- business-owned Expense Categories;
- exact category-to-ledger authority;
- category-aware direct-paid, zero-tax Expense posting;
- direct Expense reporting without double-counting financial-statement journals;
- preservation of bank/cash identity, ownership, idempotency, cash, period and reversal safeguards.

It explicitly deferred PO/WO matching, Vendor Bill settlement, GST, FX, approvals, reimbursements and recurring Expenses. It also prohibited automatic Migration 025 mapping writes.

## SOURCE CHANGE MANIFEST

The implementation changes made for this package are confined to:

- `apps/api/src/store.js` — category state, persistence snapshot, category CRUD/authorization/ledger validation, category-aware Expense posting.
- `apps/api/src/index.js` — category workspace-scoped API methods.
- `apps/api/src/server.js` — category GET/POST/PATCH routes.
- `apps/api/src/client.js` — category client methods.
- `apps/api/src/financial-reporting-service.js` — direct Expense operational reporting and reversal-aware aggregation.
- `apps/web/dashboard.html` — category selection, linked-ledger display and minimal category creation controls.
- `apps/web/dashboard.js` — category loading, fail-closed selection, category creation and category-aware submission.
- `tests/expense-category-reporting.test.js` — focused category, isolation, posting and reporting coverage.

The following files were already modified or untracked before this package and were preserved rather than treated as a clean implementation boundary: `apps/api/src/postgres-accounting.js`, `tests/expense-accounting.test.js`, `apps/api/src/ledger-authority.js`, `tests/accounting-ownership-visibility.test.js`, `tests/accounting-scope-delegation.test.js`, `tests/e2e-session-fixture.test.js`, and `tests/postgres-book-identity.test.js`. Exact staging must be reconciled independently before any commit.

## CATEGORY SCHEMA AND CONTRACT

Categories use the existing state/persistence model with these fields:

```text
id
businessId
name
defaultLedgerAccountId
status: active | inactive
createdByUserId, updatedByUserId, createdAt, updatedAt
```

Names are normalized and unique within a business. Creation and updates require the existing Expense posting authorization policy. A category mapping must resolve to exactly one active, business-owned expense ledger with debit normal balance. Category creation never creates a ledger.

The persisted state snapshot now carries `expenseCategories`, and the existing counter mechanism carries `expenseCategory` IDs. No database migration or direct PostgreSQL write was performed.

## CATEGORY PERMISSIONS

Category creation and mapping/status changes use the same owner/admin/accountant write authority as Expense posting. Workspace authorization remains enforced by `createApi()` before store mutation. Categories are listed only for the authorized business. Cross-business category IDs and invalid mappings fail closed.

## CATEGORY-TO-LEDGER RESOLUTION

When `categoryId` is supplied, the backend:

1. verifies category ownership and active status;
2. resolves the persisted `defaultLedgerAccountId` through the shared business resolver;
3. validates expense account type and debit normal balance;
4. rejects a conflicting client-supplied `expenseAccountId`;
5. persists the category ID/name snapshot and the exact resolved ledger ID on the Expense.

Legacy callers without `categoryId` retain the existing account-ID/code transition path. They are not assigned invented historical categories. New category-driven posting does not use account code as the authoritative identity.

## EXPENSE UI FLOW

The existing Purchases Expense form now loads active categories and eligible funding accounts. The linked expense ledger is displayed but disabled for direct editing. Category creation requires a name and an eligible ledger selected from the existing accounting authority. The browser submits `categoryId`; the backend remains authoritative for all financial validation and posting.

No PO/WO reference was added. Ordinary direct Expenses remain independent of procurement and payable workflows.

## PO/WO REQUIREMENT

PO/WO is **not mandatory**. Full matching, supplier settlement and duplicate-recognition prevention remain deferred. Vendor Bills remain the payable authority.

## BACKWARD COMPATIBILITY

Existing Expense records remain readable with their original `expenseAccountId`, journal ID and reversal links. Legacy records without a category are reported as `Uncategorised`. Category mapping changes affect future postings only; they do not rewrite existing Expense records or journals. Inactive categories remain available for historical reporting but cannot be used for new category-driven posting.

## FINANCIAL REPORTING AUTHORITY

`buildExpenseSummary()` now combines:

- existing Vendor Bill/Vendor Credit purchase-register rows; and
- direct `state.expenses` grouped by category and exact ledger, with reversal amounts and counts.

The report exposes direct-Expense totals and category/ledger rows. Profit and Loss remains journal-line authoritative; direct Expenses are not added a second time to general-ledger totals. Vendor Bill/payable rows remain distinguishable from direct Expense rows.

## DOUBLE-COUNT PREVENTION

Direct Expense operational totals are derived from Expense records. Financial-statement totals continue to derive from posted journal lines. The implementation does not append direct Expense records to journal-line totals, and reversal amounts reduce the operational net. Focused tests confirmed a single direct Expense produces one operational amount and one journal-derived P&L amount.

## TEST RESULTS

| Check | Result |
|---|---:|
| Focused Expense + category tests | 15 passed, 0 failed |
| Ownership, scope, fixture and bank/cash regressions | 13 passed, 0 failed |
| Combined relevant regression set | 28 passed, 0 failed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `git diff --check` | Passed; existing LF/CRLF warnings only |

Focused coverage includes category creation, normalized duplicate rejection, inactive-category rejection, conflicting ledger rejection, business isolation, exact ledger posting, Expense idempotency/reversal safeguards and direct reporting.

## HISTORICAL INTEGRITY

No historical Expense, journal, bank/cash ledger identity, opening balance, Migration 025 fingerprint or mapping row was changed. No bulk category backfill was performed.

## MIGRATION 025 BLOCKER

Migration 025 was not rerun and no mappings were inserted. Report 238 remains the controlling manifest for the separately authorized `5100`/`5300` compatibility operation. `1120` and `1131` remain excluded. This implementation does not automatically repair or infer those mappings.

## POSTGRESQL PROJECTION LIMITATION

Source-level bank/cash identity regressions pass, but this phase did not execute the direct live PostgreSQL book projection or perform a new isolated database write. Persistence/reload, mapping remediation and multi-process runtime evidence remain independent acceptance gates.

## BROWSER ACCEPTANCE DEPENDENCY

The Web changes were syntax-checked but not authenticated through a complete browser workflow in this phase. Category creation, category selection, direct posting, insufficient-cash behavior, reversal, workspace switching and reporting still require independent browser acceptance against an approved isolated environment.

## INDEPENDENT ACCEPTANCE CHECKLIST

The next acceptance must independently verify:

- category creation, duplicate prevention, authorization and business isolation;
- exact ledger mapping, inactive/stale mapping rejection and client-ledger conflict rejection;
- category-driven bank and cash Expenses without PO/WO;
- atomic journal balance, idempotency, cash concurrency and rejection atomicity;
- category mapping changes do not alter historical journals;
- direct Expense reporting by category, ledger, period and business;
- Vendor Bill totals remain separate;
- reversal reason and reconciliation protection remain intact;
- persisted PostgreSQL reload and exact bank/cash book identity;
- authenticated browser behavior and stale workspace fail-closed handling.

## FINAL VERDICT

**IMPLEMENTATION COMPLETE — EXTERNAL MAPPING AND LIVE POSTGRESQL GATES REMAIN.**

The consolidated source package is implemented and ready for independent acceptance. It was not staged, committed, pushed or deployed. Migration 025 remediation, direct live PostgreSQL projection, full browser acceptance and production deployment remain explicitly outside this phase.
