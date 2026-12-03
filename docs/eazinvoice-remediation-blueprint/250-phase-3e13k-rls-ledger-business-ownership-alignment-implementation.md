# Phase 3E.13K — RLS/Ledger Business Ownership Alignment Implementation

## Final verdict

**READY FOR INDEPENDENT LIVE RLS ACCEPTANCE**

The source correction aligns PostgreSQL accounting operations with the existing `business_id` RLS contract. No PostgreSQL DDL or database writes were executed. The retained `biz_0018` and `biz_0019` fixtures were not changed, and Expense posting remains paused pending independent live acceptance.

## Baseline and safety

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- Expected baseline remains `fc5b196942249c61cb953f96f94195718a44b4f3`.
- No staging, commit, push or deployment was performed.
- No PostgreSQL schema, policy, mapping, fixture or financial-record changes were performed.
- Existing unrelated working-tree and untracked files were preserved.

## Implemented correction

### 1. Business scope is explicit and fail-closed

`requiredBusinessId()` now rejects accounting operations without an authorized business context. Accounting reads and writes no longer silently fall back to owner-only scope when the active RLS boundary is unavailable.

### 2. Ledger writes satisfy the active RLS contract

Ledger accounts, derived ledger transactions, ledger entries, manual journal entries and journal lines now populate `business_id` from the validated business context. `company_id` is retained on these rows for legacy compatibility.

Existing rows are not backfilled or rewritten. Upsert behavior only fills a missing `business_id` on the row being authoritatively ensured by the current business operation.

### 3. Ledger reads use `business_id`

Account resolution, account listing, account-ledger reads, journal reads, GST ledger reads, trial-balance scope and derived posting queries now use `business_id` as the business predicate. The unsafe `company_id`-based tenant predicate was removed from these paths.

### 4. Transaction context is carried through accounting operations

Accounting reads and writes use `withPostgresTransaction()` with the validated `businessId` and `actorUserId`. This preserves the existing transaction-scoped `app.business_id` and `app.actor_user_id` settings required by forced RLS.

### 5. Bank/cash identity remains persisted

Bank and cash book projection continues to resolve the bank/cash row by authorized `business_id` and then validates its persisted `ledger_account_id`. It does not revert to account-code lookup.

## Database DDL decision

No policy migration is required for this implementation candidate. Live inspection showed that the existing forced RLS policies already enforce `business_id`, and the live ledger tables already contain the `business_id` column. The defect was the application writer/reader using `company_id` and omitting the RLS-authoritative column on new writes.

Any future DDL or historical backfill would require a separate manifest and authorization. This phase does not alter existing historical rows or Migration 025.

## Changed files

- `apps/api/src/postgres-accounting.js`
- `tests/accounting-scope-delegation.test.js`

The test file is currently untracked and intentionally not staged.

## Verification

- JavaScript syntax check: passed.
- Focused ownership tests: **6 passed, 0 failed**.
- Relevant accounting/Expense regressions: **21 passed, 0 failed**.
- `git diff --check`: passed; only existing line-ending warnings were reported for unrelated dirty files.

## Independent live acceptance required

Report 250 does not claim PostgreSQL acceptance. The next independent phase must run against `eazinvoice_test` and verify, without broad RLS bypass:

- repeated account reads for `biz_0018` and `biz_0019`;
- idempotent default-account initialization with `business_id` populated;
- ledger and journal persistence under forced RLS;
- missing, stale and cross-business context rejection;
- compatibility with existing rows whose `business_id` is populated and `company_id` is null;
- bank/cash projection through persisted `ledger_account_id`;
- no cross-business visibility or financial mutation outside the authorized test flow.

## Explicit exclusions

- No RLS policy change or migration execution.
- No historical `company_id`/`business_id` backfill.
- No Migration 025 mapping remediation.
- No fixture provisioning, Expense posting, reversal or browser acceptance.
- No authentication, Android, Render or production changes.

## Final output

**Phase:** 3E.13K  
**Source correction:** implemented  
**Database correction:** not required or executed  
**Focused verification:** 6/6  
**Relevant regressions:** 21/21  
**Live PostgreSQL RLS verification:** pending  
**Final verdict:** **READY FOR INDEPENDENT LIVE RLS ACCEPTANCE**
