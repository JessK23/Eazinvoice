# PHASE 3E.13A — CONSOLIDATED EXPENSE AUDIT AND FINAL ARCHITECTURE

**Project:** EazInvoice  
**Package:** ACCT-EXPENSE-01  
**Mode:** Read-only audit and implementation blueprint  
**Baseline:** `fc5b196942249c61cb953f96f94195718a44b4f3`  
**Branch:** `main`

## EXECUTIVE SUMMARY

The Expense implementation has a sound direct-paid, zero-tax accounting foundation. The backend validates business authorization, accounting period, currency, eligible expense and bank/cash ledgers, cash sufficiency, idempotency, balanced posting, reversal reason and reconciliation protection. The shared ledger resolver, business-scoped financial reads and persisted bank/cash identity correction have also passed their respective source-level acceptance gates.

The module is not yet closed for end-to-end financial use. Two closure gaps are material:

1. `5100` and `5300` Migration 025 compatibility mappings remain absent. Report 238 verified the exact candidates, but no data write has been authorized or performed.
2. There is no business-owned Expense Category master. The current entry flow selects an expense ledger directly and falls back to code `5100` when no explicit ledger is supplied.

Direct Expense reporting is also incomplete: `buildExpenseSummary()` currently groups the purchase register, which is principally Vendor Bill/Vendor Credit data, and does not include direct `state.expenses` as a distinct authoritative source. This is a financial reporting gap, not a reason to merge direct Expenses with Vendor Bills.

The recommended next step is one cohesive implementation package for categories and direct-Expense reporting, plus a separately authorized two-row mapping remediation. No mapping, migration, posting, schema, source, or production change was performed by this audit.

## CURRENT IMPLEMENTATION MATRIX

| Area | Classification | Evidence and limitation |
|---|---|---|
| Direct Expense creation | Implemented; source accepted, runtime gate open | `apps/api/src/store.js`: `createExpenseLocal()`, `createExpense()`; `apps/api/src/index.js`: `createExpense()`; `tests/expense-accounting.test.js`. Uses atomic state mutation, idempotency and balanced journal posting. |
| Expense listing and detail | Implemented; source accepted | `listExpensesForUser()` and `getExpense()` in `apps/api/src/store.js`; Web list in `apps/web/dashboard.js` and `apps/web/dashboard.html`. Business/team visibility is applied. |
| Expense reversal | Implemented; source accepted | `reverseExpenseLocal()` / `reverseExpense()` in `apps/api/src/store.js`; reason, period, idempotency and reconciliation guards are present. |
| Expense Web creation | Implemented; browser acceptance previously blocked by accounting identity state | `apps/web/dashboard.html` and `apps/web/dashboard.js`; the client submits selected account IDs and does not calculate journals. |
| Chart of Accounts | Implemented and business-scoped | `apps/api/src/accounting-service.js` and `apps/api/src/accounting-chart.js`; default accounts are initialized per business and financial years reuse stable account identities. |
| Account groups / P&L classification | Partially implemented | Canonical roles and account types exist, including operating expense and provider fee expense. A separate Expense-category group system was not found. Do not introduce a parallel account-group hierarchy. |
| Bank/cash accounts | Implemented; source accepted, direct live projection limitation remains | Persisted `bankAccount.ledgerAccountId` is authoritative. `apps/api/src/postgres-accounting.js` no longer uses an account-code fallback in the corrected book path. Operational `1120`/`1131` identities are not Migration 025 default-account mappings. |
| Journal posting | Implemented; source accepted | `postExpenseRecorded()` and `postExpenseReversed()` are called by the Expense store; debit is the selected expense ledger and credit is the selected bank/cash ledger. |
| Expense reporting | Partially implemented | `apps/api/src/financial-reporting-service.js`: `buildExpenseSummary()` currently reduces `buildPurchaseRegister()` rows. Direct `state.expenses` are not included as direct-Expense rows. |
| Purchase Orders / Work Orders | Implemented separately; accepted Web lifecycle | Existing PO/WO lifecycle is not an Expense accounting source and does not provide a safe basis for automatic Expense recognition. |
| Vendor Bills / payables | Implemented separately; accepted | Vendor Bill payment and payable authority must remain distinct from direct-paid Expenses. |
| Expense Category master | Not implemented | No business-owned category collection/API/CRUD contract was found. Current UI selects `expenseAccountId` directly. |
| Category-to-ledger linking | Not implemented | Current direct account selection is not a category master and does not provide historical category identity. |
| Permissions / audit | Implemented in reviewed scope | `expenseActorCanPost()` enforces owner/admin/accountant posting authority; existing business audit and financial-event mechanisms are reused. Category management must use equivalent authorization. |
| Financial years / periods | Implemented in reviewed scope | Expense posting calls `validateAccountingPosting()` and does not silently move an expense date into another period. |
| Migration 025 mappings | Verified candidates, not remediated | Report 238 identifies `acct_0148` → `operating_expense`/5100 and `acct_0150` → `provider_fee_expense`/5300. Existing mapping rows are zero. |

## ACCEPTED COMPONENTS

The following work is preserved and should not be redesigned by the next package:

- Direct-paid, zero-tax Expense accounting contract.
- Atomic Expense and reversal state/journal behavior.
- Idempotency and cash sufficiency controls, including the isolated PostgreSQL concurrency verification already reported.
- Reconciled-transaction reversal protection and mandatory reversal reason.
- Shared business ledger resolver and business-scoped financial visibility.
- Exact persisted bank/cash ledger identity, including operational cash ledger `1131`.
- E2E PostgreSQL fixture transaction handling.
- Existing Invoice, PO/WO and Vendor Bill authorities.
- Stable business Chart of Accounts and financial-year behavior.

These acceptances are source/runtime evidence for their respective scopes; they do not waive the open live book-projection and production gates.

## CONFIRMED GAPS

### 1. Durable mapping prerequisite

Report 238 provides the narrow manifest for `biz_0014`:

- `acct_0148` / code `5100` → `operating_expense`.
- `acct_0150` / code `5300` → `provider_fee_expense`.

The rows must be inserted only by a separately authorized, transactional operation with before/after checks and rollback evidence. `1120` and `1131` must remain excluded; neither is to be inferred into a default Chart of Accounts mapping. This audit performs no data remediation.

### 2. Category authority

The current form exposes an Expense Account selector (`expenseAccountId`) rather than a category selector. `createExpenseLocal()` resolves the selected account and has a `5100` code fallback. That is acceptable as historical/backward-compatible behavior during transition, but it is not the target category contract.

### 3. Direct Expense reporting

`buildExpenseSummary()` currently derives rows from the purchase register and therefore does not provide a complete direct-Expense-by-category/ledger report. Extending the existing reporting service is required; a second reporting engine is not.

### 4. PO/WO reference

No safe direct-Expense reference field or cross-domain authority was found in the current Expense record or API contract. Adding a display-only or loosely validated reference would risk duplicate recognition. Optional PO/WO references should remain deferred unless a later contract explicitly proves that they are non-posting metadata and cannot create a second financial event.

## FINAL ARCHITECTURAL FLOW

```text
Authorized business workspace
        |
        v
Business-owned Expense Category
(active, unique name, exact expense ledgerAccountId)
        |
        v
Direct Expense input: date, payee, amount, description, currency
        |
        +--> exact active bank/cash account and persisted ledgerAccountId
        |
        v
Backend authority checks:
authorization -> business scope -> period -> currency/tax -> account shape
-> cash sufficiency/serialization -> idempotency
        |
        v
One atomic financial event:
Dr category-linked expense ledger
Cr selected bank/cash ledger
        |
        +--> direct Expense record and journal remain linked and immutable
        |
        +--> reports read direct Expenses and Vendor Bills as separate sources
        |
        v
Controlled reversal with reason and reconciliation guard
```

The separate procurement path remains:

```text
PO/WO -> Vendor Bill / payable authority -> authorized payment
```

It must not also create a direct Expense for the same economic event.

## CHART OF ACCOUNTS CONTRACT

Each business owns logically independent ledger identities. Financial years reuse those stable accounts; they do not create a second Chart of Accounts merely because a new year is opened. Account code is a label, not a globally unique identity.

Expense categories must reference an exact persisted `ledgerAccountId` that:

- belongs to the selected business;
- is active and posting-eligible;
- has account type `expense` and debit normal balance;
- resolves through the accepted business ledger authority;
- is not a bank, cash, clearing, liability, GST, or customer-control account;
- remains unchanged for already-posted Expenses if the category mapping later changes.

The existing roles remain authoritative. `5100` is `operating_expense`; `5300` is `provider_fee_expense`. They are not interchangeable and neither should be treated as a universal Expense account. Category groups such as Direct Expenses, Indirect Expenses, Finance Costs and Other Expenses may be represented through existing account/group metadata where available; a parallel group model is not justified by this audit.

## EXPENSE CATEGORY DESIGN

The smallest practical category master is business-owned and contains:

```text
id
businessId
name
defaultLedgerAccountId
status: active | inactive
createdByUserId, createdAt, updatedAt
```

Required behavior:

- Category names are unique within a business using normalized comparison.
- Creation and mapping changes require the existing owner/admin/accounting authorization policy.
- The linked ledger is validated by the shared resolver and account-shape checks before save.
- Category creation never creates a ledger silently.
- Deactivation prevents new posting but does not alter historical Expense or journal rows.
- Changing a category mapping affects future selections only; historical records retain their exact ledger and category identity.
- The Expense record should retain `categoryId` and a snapshot/display name while continuing to retain `expenseAccountId` for backward compatibility.
- Missing or inactive categories must fail closed for new category-based posting. Existing legacy records remain readable.

The implementation should first reuse the existing state/persistence conventions. A PostgreSQL table or migration is required only if the current authoritative persistence path cannot safely persist categories; such a schema change is outside this read-only gate and must be included explicitly in the later implementation boundary.

## PO/WO INTEGRATION DECISION

Direct Expenses remain independent of PO/WO and do not require a procurement reference. Full PO/WO matching, receipt matching, supplier settlement, and duplicate-recognition prevention across payable documents are deferred. The accepted Vendor Bill/payment authority remains the only payable settlement path.

An optional reference may be reconsidered only if all of the following are demonstrated: it is validated against the selected business, it is non-posting metadata, it does not change payable balances, and it cannot cause the same economic event to be recognized twice. No such contract currently exists, so it is P1/deferred rather than a current implementation requirement.

## BANK/CASH AUTHORITY

The selected funding account must be the persisted bank/cash record, and its exact `ledgerAccountId` must be used for posting and book projection. No account-code fallback is permitted. The accepted correction in `apps/api/src/postgres-accounting.js` must be preserved.

Operational ledgers `1120` and `1131` are not to be forced into Migration 025 default mappings. `1131` is a valid operational cash ledger without a direct canonical role; `1120` is held as an operational/compatibility identity pending lineage decisions. Existing fixture identities and opening-journal evidence must remain unchanged.

The direct PostgreSQL book-projection execution limitation remains open and must be completed during acceptance/runtime validation, not hidden by source-level evidence.

## MIGRATION 025 DEPENDENCIES

Migration 025 is marked complete and must not be rerun or have its fingerprint changed. Report 238 is the controlling manifest for the two missing compatibility relationships. The implementation package may be prepared around the accepted resolver and category contract, but Expense posting for a PostgreSQL business remains blocked until the separately authorized mapping transaction is completed and independently verified where those mappings are required.

No mapping rows, ledger rows, journals, or migration state were changed in this audit.

## MINIMUM P0 CLOSURE SCOPE

P0 means required for the current Expense module to be financially complete, not merely desirable:

1. Execute and independently verify the separately authorized `5100`/`5300` mapping remediation, without touching `1120`/`1131` or historical journals.
2. Add the business-owned category authority with exact ledger identity validation, duplicate prevention, active/inactive handling and authorized mapping changes.
3. Make direct Expense creation category-aware while preserving existing `expenseAccountId` compatibility and rejecting ambiguous/inactive mappings.
4. Extend the existing Expense reporting path to include direct Expenses by category, exact ledger, period and business, while keeping Vendor Bills/payables separate.
5. Complete isolated PostgreSQL persistence/reload and direct bank/cash book-projection verification for the cumulative package.
6. Complete authenticated browser acceptance of create, list/detail, insufficient cash, reversal, idempotency, workspace isolation and reporting.

Items 1, 5 and 6 are gated operations/acceptance activities; this report does not authorize them.

## DEFERRED P1/P2 FEATURES

### P1 — useful but deferrable

- Optional non-posting PO/WO reference, only after a safe contract is established.
- Category administration UI polish, filtering, pagination and richer classification displays.
- Receipt attachment linkage if the existing DocumentService can support it without changing accounting authority.
- Additional direct-versus-indirect report presentation beyond the required authoritative totals.

### P2 — future accounting enhancements

- GST/input tax for direct Expenses.
- FX and currency conversion.
- Reimbursements and employee advances.
- Recurring Expenses.
- Approval workflows.
- Supplier matching, full PO/WO matching and Accounts Payable settlement.
- New procurement or tax posting models.

## EXACT IMPLEMENTATION PLAN

One consolidated implementation package should be prepared after this report:

| Area | Expected change |
|---|---|
| Category authority | Add business-owned category persistence using the existing authoritative store/persistence pattern; add create/list/update/deactivate behavior and exact ledger validation. |
| Backend Expense flow | Accept `categoryId`, resolve its current exact ledger, persist category identity/snapshot, preserve legacy `expenseAccountId`, and reject stale/inactive/ambiguous mappings. |
| Reporting | Extend `apps/api/src/financial-reporting-service.js` so direct `state.expenses` are included and grouped by category, exact ledger, period and business; do not rewrite posted journals. |
| API/client | Add only category endpoints and request fields needed by the contract in `apps/api/src/index.js` and `apps/api/src/client.js`; retain existing Expense endpoints. |
| Web | Replace direct account selection with category selection plus an authoritative account label in `apps/web/dashboard.html` / `apps/web/dashboard.js`; keep funding account selection and backend validation. |
| Tests | Add category authorization, duplicate, inactive, mapping, isolation, historical-stability, reporting, idempotency and PostgreSQL/browser integration coverage. |
| Data | Keep mapping remediation as a separately authorized two-row transaction. Do not rewrite historical journals or rerun Migration 025. |

The likely source boundary is `apps/api/src/store.js`, `apps/api/src/index.js`, `apps/api/src/financial-reporting-service.js`, `apps/api/src/client.js`, `apps/web/dashboard.js`, `apps/web/dashboard.html`, and focused tests. This is a planning boundary, not authorization to edit or stage those files. A new module or migration is permitted only if the existing persistence contract cannot represent categories safely, and must then be explicitly justified.

Rollback must be additive and reversible: disable category creation/posting behind the existing authority, preserve legacy `expenseAccountId` reads, and remove only newly introduced category records or schema objects through a reviewed rollback procedure. Never delete or rewrite posted Expense/journal history.

## END-TO-END ACCEPTANCE PLAN

### No-write/source-level checks

- Category name normalization and duplicate prevention.
- Category ledger type, normal balance, business ownership and active-state validation.
- Unauthorized creation/mapping/deactivation rejection.
- Cross-business category and Expense isolation.
- Legacy Expense read compatibility.
- Direct Expense without a PO/WO reference.
- Reversal reason, reconciliation guard and idempotency.
- Direct reporting shape and separation from Vendor Bill/payable totals.
- No account-code fallback and no silent ledger creation.

### Isolated PostgreSQL transaction checks

- Category persistence, reload and mapping stability.
- Two simultaneous cash-funded Expenses cannot double-spend.
- Rejected posting leaves no Expense, journal, balance or category-consumption mutation.
- Exact bank/cash `ledgerAccountId` survives reload and book projection.
- Expense and reversal journals are balanced and linked.
- Repeated idempotent submission creates one financial event.
- Historical journals are byte-for-byte/identity stable after category mapping changes.
- Mapping remediation changes only the two approved mapping rows.

### Browser checks

- Authenticated owner and authorized accountant select the active business.
- Category list is business-scoped; linked ledger is visible but not user-invented.
- Create, list/detail, insufficient-cash rejection and controlled reversal work through Chromium.
- Changing workspace during delayed reads/actions fails closed.
- Direct Expense reporting shows the posted record once and does not add it to Vendor Bill totals.
- Unauthorized users cannot create, map, reverse or read another business's Expenses.

### Explicit open gates

The following are not established by this audit: the separately authorized mapping write, direct live PostgreSQL book-projection execution, complete browser workflow after mapping remediation, production configuration, Render deployment and production database behavior.

## RISKS AND STOP CONDITIONS

Stop before implementation or acceptance if:

- a category cannot be persisted atomically with its business and exact ledger identity;
- an account can be resolved only by code rather than exact business-owned identity;
- the category mapping would require creating a ledger implicitly;
- the `5100`/`5300` candidates become ambiguous or differ from Report 238;
- a proposed PO/WO reference could create or imply a second accounting event;
- direct reporting cannot distinguish direct Expenses from Vendor Bills;
- PostgreSQL persistence/reload or advisory-lock behavior differs from source-level assumptions;
- any change would rewrite historical journals, migration fingerprints, or accepted bank/cash identities.

## FINAL VERDICT

**READY FOR ONE CONSOLIDATED EXPENSE IMPLEMENTATION PACKAGE — MAPPING REMEDIATION AND RUNTIME GATES REMAIN SEPARATE.**

The current Expense architecture is sufficiently defined for one bounded implementation package covering business-owned categories, category-to-ledger authority, and direct-Expense reporting. The separately authorized `5100`/`5300` data remediation must remain outside that implementation until executed and independently verified. No source, schema, database, staging, commit, push, or deployment action was performed in Phase 3E.13A.
