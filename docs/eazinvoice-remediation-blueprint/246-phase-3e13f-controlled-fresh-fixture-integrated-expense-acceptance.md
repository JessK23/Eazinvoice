# Phase 3E.13F — Controlled Fresh-Fixture Provisioning and Integrated Expense Acceptance

## Final verdict

**BLOCKED — POSTGRESQL RLS ACCOUNTING READ CONTEXT**

The authorized synthetic identity provisioning succeeded in `eazinvoice_test`, but the first business-scoped accounting account read failed before category, funding, opening-balance, Expense, reversal, or browser financial workflows could proceed.

## Authorization and boundary

The execution used only the explicit `.env.test.local` connection to `eazinvoice_test`. The normal `eazinvoice` database, historical `biz_0014` mapping manifest, source code, configuration files and production environment were not modified.

Baseline remained:

- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`

Report 245 was read in full and its exclusions were preserved. No Migration 025 mapping was inserted or inferred.

## Provisioning result

The guarded local E2E session endpoint returned HTTP 201 and created the authorized synthetic fixture:

- Owner/test identity: `usr_0018`
- Primary test business: `biz_0018`
- Isolated second business: `biz_0019`
- A second synthetic owner, subscriptions and membership were provisioned as part of the existing E2E fixture contract.

These generated identities are test data, not historical accounting identities. The local server was stopped after the blocker was confirmed.

## First blocked operation

The authenticated request:

`GET /accounting/accounts?businessId=biz_0018`

failed with PostgreSQL:

`new row violates row-level security policy for table "eazinvoice_ledger_accounts"`

The failure occurred before any Expense category or financial account could be selected.

## Evidence and root-cause boundary

Read-only database inspection verified:

- Database: `eazinvoice_test`
- Local PostgreSQL 17.11 on loopback, port 5432
- `eazinvoice_ledger_accounts` has RLS enabled and forced.
- Its tenant policy requires either `app.business_id` or the service bypass setting.
- The application accounting path resolves the business in `getLedgerAccounts()`, runs the authority check in a transaction with context, then reads accounts through a separate `withPostgresClient()` connection. That second connection does not carry the business RLS context.

This is a runtime integration defect at the accounting read boundary, not an Expense category or payment defect. No source correction was authorized in Phase 3E.13F.

## Financial-record boundary

Read-only service-level inspection confirmed, for `biz_0018` and `biz_0019`:

- Bank accounts: `0`
- Opening-balance sets: `0`
- Expense categories: `0`
- Expenses: `0`
- Expense reversals: `0`
- Accounting journals: `0`

Therefore no Expense, journal, opening balance, funding account, category, reversal or browser financial transaction was created by this phase.

## Required next action

Stop fresh-fixture acceptance. Independently correct or otherwise authorize the smallest accounting-read context fix so that every business-scoped ledger read executes with the validated RLS context on the same database connection. Re-accept that correction before resuming fixture provisioning.

Do not disable RLS, grant broad bypass privileges, use the normal `DATABASE_URL`, insert ledger rows directly, or continue with financial/browser writes while account resolution is blocked.

The two synthetic businesses may be retained as isolated test fixtures for the subsequent corrected run, subject to the approved fixture cleanup/retention policy; they contain no financial records from this phase.

