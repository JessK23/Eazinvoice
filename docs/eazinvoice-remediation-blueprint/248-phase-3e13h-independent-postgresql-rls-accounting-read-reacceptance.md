# Phase 3E.13H — Independent PostgreSQL RLS Accounting Read Re-Acceptance

## Final verdict

**CORRECTION REQUIRED — LIVE RLS READ STILL BLOCKED**

The Phase 3E.13G source correction was independently challenged against the retained PostgreSQL fixtures. The account read remained blocked, so Expense acceptance did not resume.

## Scope and safety

- Existing synthetic businesses reused: `biz_0018` and `biz_0019`.
- No new fixture provisioning was performed.
- No categories, bank/cash accounts, opening balances, Expenses, reversals or journals were created.
- No database rows were written by this acceptance phase.
- No source, configuration, staging, commit, push or deployment changes were made.

## Live checks

The guarded local E2E session replay succeeded and produced an authenticated test session. The following read-only account requests were then attempted:

- `biz_0018` repeated three times;
- `biz_0019` once; and
- an unauthorized business scope once.

All account-read attempts returned HTTP 400 with:

`new row violates row-level security policy for table "eazinvoice_ledger_accounts"`

Therefore repeated-read success, account visibility and cross-business isolation could not be accepted through the actual API path.

## Remaining root-cause evidence

The Phase 3E.13G correction correctly changed `getLedgerAccounts()` to retain `businessId` and actor context on its query transaction. Independent execution shows that this is insufficient because the failure occurs while the accounting-authority path attempts to ensure or resolve ledger rows under forced RLS.

The current schema and policy use different ownership columns:

- `eazinvoice_ledger_accounts` is defined with `company_id` as its business scope.
- The generic forced-RLS policy created by Migration 022 uses `business_id = eazinvoice_current_business_id()` for ledger accounts.
- The accounting authority inserts and resolves ledger rows using `company_id`.

This is a schema/policy contract mismatch, not a reason to disable RLS or grant the test role a broad bypass. A further correction must align the RLS predicate with the persisted ownership contract while preserving tenant isolation and all existing authorization checks.

## Financial boundary

The failed reads occurred before account selection. The retained synthetic businesses still have no financial acceptance records from this sequence. No Expense, journal, opening balance, category, bank account or reversal was created.

## Required next action

Prepare a narrowly scoped RLS policy/schema alignment correction and independently test it against both synthetic businesses, including unauthorized-scope rejection and repeated reads. Do not resume Report 245 financial provisioning until that correction passes live PostgreSQL acceptance.

Do not disable RLS, add broad privileges, use `app.rls_bypass` in user-facing reads, or modify historical mappings.

