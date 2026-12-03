# PHASE 3E.13C — INDEPENDENT INTEGRATED EXPENSE ACCEPTANCE

**Project:** EazInvoice  
**Package:** ACCT-EXPENSE-01  
**Baseline:** `fc5b196942249c61cb953f96f94195718a44b4f3`  
**Branch:** `main`  
**Mode:** Independent source acceptance and non-destructive testing

## BASELINE

Verified:

```text
branch: main
HEAD: fc5b196942249c61cb953f96f94195718a44b4f3
origin/main: fc5b196942249c61cb953f96f94195718a44b4f3
staging index: empty
```

The repository contains pre-existing modified and untracked accounting, fixture, Android and remediation artifacts. They were preserved. No source, test, database, staging, commit, push or deployment changes were made during this acceptance.

## INDEPENDENT SOURCE REVIEW

The cumulative implementation was inspected against Reports 239 and 240.

### Accepted in source review

- Business-owned Expense Categories with stable IDs, normalized business-local names, active/inactive state and exact `defaultLedgerAccountId`.
- Existing owner/admin/accountant Expense authorization reused for category creation and mapping changes.
- Exact business-scoped category-to-ledger resolution with expense/debit account validation.
- Client ledger conflicts rejected at the backend boundary.
- Category identity and mapped ledger snapshot retained on newly posted Expenses.
- Legacy Expenses remain readable without invented historical categories.
- Direct Expense operational reporting includes category/ledger and reversal-aware totals.
- Profit & Loss remains journal-line authoritative; Expense records are not appended to journal totals.
- Existing idempotency, cash sufficiency, period, currency, zero-tax, reversal and reconciliation safeguards remain in the posting path.
- Persisted bank/cash `ledgerAccountId` authority and the accepted no-code-fallback correction remain intact.

### Scope preserved

PO/WO matching, Vendor Bill settlement, GST, FX, reimbursements, recurring Expenses and approvals remain outside this package.

## CATEGORY ACCEPTANCE

| Check | Result | Evidence |
|---|---|---|
| Create valid category | PASS | Focused category test |
| Duplicate name in one business | PASS | Normalized duplicate rejection test |
| Same name in another business | PASS | Business-isolation test |
| Cross-business category/ledger | PASS | Business-scoped resolver and category test |
| Invalid ledger mapping | PASS | Exact resolver/account-shape validation |
| Unauthorized creation | PASS | Existing Expense authorization regression |
| Inactive category posting | PASS | Inactive-category rejection test |
| Client-supplied conflicting ledger | PASS | Conflict rejection test |
| Exact ledger ID resolution | PASS | Posted Expense retains mapped ledger ID |
| Historical stability | PASS by source/test scope | Mapping changes affect future records; no history rewrite path |
| Category UI | PASS by static Web tests | Category controls and backend client contract present; live browser not run |

No category or Expense was created in the retained PostgreSQL fixtures.

## ACCOUNTING ACCEPTANCE

The isolated in-memory acceptance suite independently exercised:

- direct Expense without PO/WO;
- payee, amount, currency and zero-tax validation;
- exact expense-ledger debit and bank-funded credit;
- idempotent replay and changed-payload rejection;
- cash insufficiency rejection;
- unauthorized posting rejection;
- balanced journal persistence;
- controlled reversal and mandatory reason;
- reconciled-bank reversal blocking;
- no partial Expense/journal persistence after posting failure; and
- business/tenant isolation.

The accepted shared resolver and bank/cash identity regressions also passed. No historical journal or bank/cash identity was modified.

## REPORTING ACCEPTANCE

The direct Expense reporting correction passed focused verification:

- category and exact ledger grouping;
- period filtering;
- business scoping;
- reversal-aware net totals;
- legacy uncategorized fallback; and
- consistency between operational Expense reporting and journal-derived Profit & Loss.

The reporting implementation keeps two authorities distinct:

1. operational Expense detail comes from Expense records and category/ledger references;
2. financial-statement totals come from posted journal lines.

The focused test confirmed one posted direct Expense contributes once to the operational report and once through the authoritative journal projection, without the report adding the record a second time to Profit & Loss.

## POSTGRESQL PROJECTION

**BLOCKED / NOT RUN IN THIS GATE.**

The prior accepted read-only PostgreSQL evidence establishes the retained isolated fixture identities:

- bank `bacc_0011` → `acct_0151` / code `1120`;
- cash `bacc_0012` → `acct_0152` / code `1131`;
- business `biz_0014` scope preserved.

Report 237 explicitly records that the actual PostgreSQL book-projection execution was not independently run. This acceptance did not start an application session or perform a database write to bypass that limitation. The exact prerequisite is an approved authenticated read-only projection harness against `eazinvoice_test`.

## BROWSER ACCEPTANCE

**SOURCE-LEVEL READY; FINANCIAL BROWSER POSTING BLOCKED.**

The relevant static Web tests passed for:

- Purchases-owned Expense entry;
- backend contract fields and retry identity;
- account/funding selectors;
- Expense list/detail/reversal rendering;
- workspace and lifecycle guards; and
- category UI source integration.

Authenticated browser creation, cash rejection, reversal, reporting and workspace-isolation transactions were not run in this gate. They require the mapping prerequisite and an approved isolated PostgreSQL browser environment. No authentication bypass or fabricated session was used.

## MIGRATION 025 DEPENDENCY

Report 238 remains the controlling manifest:

- `acct_0148` → `operating_expense` / 5100;
- `acct_0150` → `provider_fee_expense` / 5300;
- `1120` and `1131` explicitly excluded.

The current retained read-only evidence reports zero mapping rows. No mapping was inserted, Migration 025 was not rerun, and its status/fingerprint was not changed.

The mapping dependency is external to the category source implementation. It remains a separate explicit data-write authorization and independent post-write verification gate.

## TEST RESULTS

| Suite/check | Result |
|---|---:|
| Integrated Expense, Web, ownership, resolver and bank/cash tests | **41 passed, 0 failed** |
| Syntax checks | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `git diff --check` | Passed; existing LF/CRLF warnings only |
| Live PostgreSQL book projection | Not run / blocked |
| Authenticated browser financial posting | Not run / blocked |

No implementation correction was identified by this acceptance.

## ACCEPTANCE MATRIX

| Area | Result |
|---|---|
| Category model | PASS |
| Category permissions | PASS |
| Category management UI | PASS at source/static-test level |
| Category-to-ledger resolution | PASS |
| Direct Expense posting | PASS in isolated source tests |
| Bank/cash identity | PASS by accepted source/regression evidence; live projection open |
| Reversal | PASS |
| Reporting totals | PASS in focused source tests |
| Financial statements | PASS by journal-authority trace and focused P&L check |
| Tenant isolation | PASS |
| Historical compatibility | PASS by source/test evidence |
| PostgreSQL projection | BLOCKED — approved live projection harness not executed |
| Browser rendering | PASS at static Web-test level |
| Browser financial posting | BLOCKED — mapping and isolated authenticated DB workflow required |
| Migration 025 integrity | PASS for preservation; remediation pending |

## EXACT REMAINING BLOCKERS

1. **Migration 025 data remediation:** the two verified `5100`/`5300` mapping rows remain absent. A separate explicit authorization is required before any write to `eazinvoice_test`.
2. **Live PostgreSQL book projection:** direct read-only execution against `eazinvoice_test` remains unverified.
3. **Authenticated browser financial acceptance:** creation, cash insufficiency, reversal, reporting and tenant-isolation transactions remain unexecuted in the isolated PostgreSQL browser environment.

These are acceptance/environment gates, not a newly identified category or reporting source defect.

## MINIMUM CLOSURE ACTIONS

1. Authorize and execute only the two-row transactional mapping procedure from Report 238 against `eazinvoice_test`, with invariant checks and rollback on mismatch.
2. Independently verify the exact two rows and unchanged ledger, journal, bank/cash, opening-balance and migration invariants.
3. Execute the corrected PostgreSQL book projection read-only for both persisted bank and cash identities.
4. Run authenticated browser acceptance for category management, direct bank/cash Expense posting, rejection atomicity, reversal, reporting and business isolation.
5. Perform the controlled commit-boundary review; do not include Report 241 or unrelated worktree changes automatically.

## FINAL VERDICT

**INTEGRATED EXPENSE ACCEPTED — MAPPING AND LIVE BROWSER GATES REMAIN.**

The consolidated category and reporting implementation passed independent source and regression acceptance. No correction is required before the separately authorized mapping remediation and final PostgreSQL/browser acceptance work. Nothing was staged, committed, pushed or deployed.
