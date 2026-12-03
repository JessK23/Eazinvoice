# Phase 3E.13G — PostgreSQL RLS Accounting Read Context Correction

## Verdict

**READY FOR INDEPENDENT RLS RE-ACCEPTANCE**

The correction is narrowly implemented and remains uncommitted. It preserves RLS, tenant authorization, the accepted ledger resolver and the existing Expense financial authority.

## Root cause

`getLedgerAccounts()` in `apps/api/src/postgres-accounting.js` validated the business through a transaction, then read ledger accounts through a separate `withPostgresClient()` connection. The RLS policy requires the authorized `app.business_id` context on the query connection, so the account read failed against the forced-RLS test database.

## Correction

The ledger-account read now uses `withPostgresTransaction()` and carries:

- `businessId: options.companyId || undefined`
- `actorUserId: ownerUserId`

The existing `requireAccountingAuthority()` check remains in place. RLS is not disabled, no privileges were broadened, and no fallback to account-code-only resolution was introduced.

## Changed files

- `apps/api/src/postgres-accounting.js`
- `tests/accounting-scope-delegation.test.js`

The test adds a regression assertion that the query connection retains business and actor context.

## Verification

- Focused accounting/ownership/Expense regressions: **22 passed, 0 failed**
- Syntax check: **passed**
- `git diff --check`: **passed**
- PostgreSQL writes during correction: **none**
- Expense, category, bank/cash and journal writes after the earlier blocker: **none**
- Commit/push/deployment: **not performed**

The authorized synthetic businesses `biz_0018` and `biz_0019` remain retained in `eazinvoice_test`; the earlier phase confirmed they have no financial records.

## Acceptance required

Independently rerun the account read against `eazinvoice_test` with the retained synthetic fixture, verify both-business isolation and repeated reads, then resume Report 245 only if the live RLS path succeeds. Do not commit this correction until that independent runtime acceptance passes.

