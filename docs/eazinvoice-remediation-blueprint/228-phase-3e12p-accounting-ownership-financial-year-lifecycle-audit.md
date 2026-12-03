# Phase 3E.12P — Accounting Ownership, Financial Year and Ledger Initialization Structure Audit

Mode: Read-only architecture and lifecycle audit
Repository: C:\Users\Jess\Documents\eazinvoice
Baseline observed: main; expected HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3
Database inspected: eazinvoice_test only; identity was postgres / eazinvoice_test
Writes: None. No source, test, PostgreSQL, staging, commit, push, or deployment changes were made.

## Executive result

Final verdict: MULTIPLE ACCOUNTING OWNERSHIP DEFECTS CONFIRMED

The business and financial-year concepts are present and business-keyed, but the complete ownership lifecycle is not one canonical accounting structure:

1. User creation automatically creates a default business, but business creation does not eagerly create a financial year or chart.
2. Default chart accounts and periods are created lazily by later accounting operations.
3. PostgreSQL contains parallel legacy business_id and canonical company_id account identities for the same business and account codes.
4. Migration 025 is marked completed for biz_0014, but its durable mapping table is empty for that business.
5. Several financial-list/read helpers still filter by ownerUserId rather than the validated business workspace, which can exclude authorized team members from bank, financial-year, period, and year-end views.

The shared resolver correction in Report 227 remains useful and narrow, but it does not establish the underlying business initialization and durable account-ownership contract.

## 1. Source and schema evidence

Inspected:

- apps/api/src/store.js
- apps/api/src/index.js
- apps/api/src/accounting-service.js
- apps/api/src/accounting-period-service.js
- apps/api/src/year-end-close-service.js
- apps/api/src/postgres-accounting.js
- apps/api/src/postgres-core-sync.js
- apps/api/src/accounting-chart.js
- database/migrations/008_accounting_foundation.sql
- database/migrations/013_financial_events_accounting_posting.sql
- database/migrations/020_accounting_periods_balance_sheet_readiness.sql
- database/migrations/021_year_end_close_retained_earnings_roll_forward.sql
- database/migrations/023_transactional_financial_persistence.sql
- database/migrations/025_accounting_authority_alignment.sql
- relevant accounting, scope-delegation, persistence, banking, and year-end tests

Relevant schema facts:

- eazinvoice_financial_years is unique on business_id and financial_year.
- eazinvoice_accounting_periods is unique on business_id, period_type, and period_key.
- eazinvoice_ledger_accounts has a unique index on owner_user_id, company_id, and account_code, while business_id is a separate later-added column and is not part of that uniqueness key.
- Migration 025 creates durable migration and mapping tables but does not delete historical rows or alter the ledger uniqueness model.

## 2. Ownership and initialization lifecycle

User creation: createUser creates the user and calls ensureBusinessForOwner. A new user receives a default business workspace. It does not create a financial-year row or materialize the chart directly.

Explicit business creation: createBusinessForUser calls createBusinessRecord with forceNew. createBusinessRecord persists the business row only. It does not eagerly create a financial year or chart in the state store.

Default accounts: ensureDefaultAccountingAccounts lazily creates the canonical state chart by businessId and accountCode. It is invoked by posting, bank creation, reports, opening balances, and related operations. Initialization is operation-triggered rather than business-creation-triggered.

Financial years and periods: ensureFinancialYearRecord lazily creates a row keyed by businessId and financialYear. ensureAccountingPeriod lazily creates monthly periods keyed by businessId, periodType, and periodKey. Year-end close creates the next financial year and twelve periods; it does not create a second chart. This reuse rule is structurally correct.

## 3. Multi-business and multi-user behavior

Multiple businesses per user are supported: createBusinessForUser forces a new business and workspace access carries businessId. However, legacy fallbacks resolve from owner identity when businessId is omitted. Financial callers must preserve the selected business context or fail closed once a user owns multiple businesses.

Multiple users per business are supported by getBusinessWorkspaceAccess and resolveRecordsWorkspaceAccess through accepted team members and role permissions.

Financial read helpers are not uniformly workspace-based:

- listBankAccountsForUser filters non-admin accounts by ownerUserId.
- getBankAccount similarly authorizes by owner.
- listFinancialYearsForUser, listYearEndClosesForUser, and listAccountingPeriodsForUser filter non-admin records by ownerUserId.

The index layer validates a workspace but passes the workspace owner into these helpers. An accepted team member can therefore be denied visibility to financial records belonging to the shared business. This is an ownership/access consistency defect, not evidence of cross-tenant leakage.

## 4. Ledger and PostgreSQL evidence

Read-only inspection of eazinvoice_test returned:

- 17 users and 17 businesses.
- biz_0014 has bank bacc_0011 linked to legacy ledger acct_0151 / code 1120, and cash bacc_0012 linked to legacy ledger acct_0152 / code 1131.
- Opening balance set obs_0001 is posted and linked to journal ob_0012.
- No persisted eazinvoice_financial_years rows exist for biz_0014.
- One monthly period, 2026-10, exists for biz_0014.
- Most canonical codes, including 1100, 1110, 5100, 5300, and GST accounts, exist twice: a legacy acct_* row with business_id = biz_0014 and company_id null, and a canonical usr_0014:biz_0014:code row with company_id = biz_0014 and business_id null.
- 1131 has only the legacy bank/cash-linked row in this database.
- Migration AUTH-ACCOUNTING-MIGRATE-01A for biz_0014 is completed with the current chart fingerprint, but the authority mapping table has no rows for the business.

The parallel identities remain active persisted rows. Report 227 prevents ambiguous Expense selection by mapping a canonical request to the preserved state identity, but PostgreSQL consumers still require one explicit canonical ownership policy.

## 5. Test and evidence matrix

| Check | Result |
|---|---|
| A — independent business ownership | Source supports business IDs; full lifecycle test not established |
| B — default business on user creation | Confirmed in source |
| C — explicit second business | Confirmed in source; no new DB write performed |
| D — multiple users/team access | Team access source exists; financial helper owner-filter defect confirmed |
| E — chart uniqueness per business | State store is business/code idempotent; PostgreSQL has parallel legacy/canonical identities |
| F — chart created at business creation | Not confirmed; source shows lazy initialization |
| G — financial year created at business creation | Not confirmed; source shows lazy initialization |
| H — new FY reuses chart | Confirmed by year-end code; no chart creation in FY rollover |
| I — period uniqueness | Confirmed by source and PostgreSQL unique index |
| J — bank/cash linkage | Confirmed; fixtures link to stable legacy ledger IDs |
| K — opening balance linkage | Confirmed for obs_0001 to ob_0012 |
| L — journal business scope | Confirmed in state and schema paths |
| M — Migration 025 fingerprint/restart | Source and isolated row show completed current fingerprint |
| N — durable legacy mapping | Schema exists, but no mappings were present for biz_0014 |
| O — cross-business account isolation | Shared resolver and existing scope tests pass |
| P — financial reporting/FY team-member visibility | Owner-filter inconsistency remains |
| Q — concurrent initialization | No live concurrent initialization test was run |

The selected test command reported 123 passing and 53 failing tests. Failures were dominated by the known Windows localhost EACCES listener restriction and are not treated as accounting failures. Accounting authority migration, scope-delegation, and canonical chart tests passed. No full production or multi-process initialization claim is made.

## 6. Actual and recommended structures

Actual:

User -> default Business (created by createUser)
Business -> state chart accounts (lazy; businessId; acct_* IDs)
Business -> PostgreSQL canonical chart rows (companyId; owner:business:code IDs)
Business -> financial years (lazy), accounting periods (lazy), bank/cash accounts, journals and lines

Required target:

User -> Business A -> one canonical stable chart, FYs/periods, journals, bank/cash and reports
User -> Business B -> independent chart and periods
Business members -> shared Business A chart through validated role access
Legacy rows -> immutable mappings to canonical identities
Runtime lookups -> no competing owner/business fallback

## 7. Risk assessment and required correction boundary

| Risk | Rating | Required treatment |
|---|---:|---|
| Parallel legacy/canonical ledger identities | Critical | Define one durable runtime authority and validate mappings without rewriting posted journals |
| Business creation has no explicit accounting initialization state | High | Establish governed idempotent bootstrap; do not silently create accounts during unrelated reads |
| Financial-year rows absent while periods exist | High | Make FY/period bootstrap explicit and idempotent; FY rollover must not duplicate the chart |
| Team-member financial reads use owner filtering | High | Resolve financial reads by authorized business workspace |
| Owner-only fallback when business is omitted | High | Require selected business for multi-business financial operations or fail closed |
| Historical journal compatibility | Critical | Preserve posted account IDs and Migration 025 lineage; no deletion or reassignment without audited mapping |

## 8. Relationship to Phase 3E.12O

Phase 3E.12O addressed a confirmed narrow defect in Expense and bank/cash account resolution. It remains useful and should be preserved.

This audit establishes that a shared resolver alone cannot close canonical PostgreSQL ownership versus legacy state identity, business/FY initialization lifecycle, team-member visibility of financial data, and durable Migration 025 mapping completeness.

The next package should be a narrowly scoped accounting-ownership/lifecycle correction, not another Expense-specific retry and not a browser-only workaround.

## 9. Limitations

- No production database was accessed or changed.
- No Render deployment was performed.
- Live PostgreSQL persistence/concurrency for this ownership lifecycle was not re-run here.
- The isolated database is evidence for the inspected fixture, not proof for every tenant.
- Report 228 is intentionally untracked and outside any commit boundary.

## Final verdict

MULTIPLE ACCOUNTING OWNERSHIP DEFECTS CONFIRMED

Phase 3E.12P remains open. The next implementation gate should define the smallest safe correction for canonical business chart ownership, explicit financial-year bootstrap, durable legacy mapping, and workspace-based financial reads before resuming the full authenticated Expense workflow.
