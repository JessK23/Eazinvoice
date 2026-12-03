# Phase 3E.13J — PostgreSQL RLS Policy and Ledger Ownership Alignment

## Final verdict

**CORRECTION PLAN READY — EXPLICIT IMPLEMENTATION AND TEST-DATABASE APPLICATION REQUIRED**

The live isolated database confirms a schema/authority mismatch. No source changes, database writes, fixture provisioning, Expense posting, staging, commit, push or deployment were performed in this phase.

## Baseline and safety

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- Existing unrelated working-tree and untracked changes were preserved.
- The isolated database was used read-only: `eazinvoice_test`, role `eazinvoice_test_runtime`, loopback PostgreSQL 17.11 at `::1:5432`.
- Synthetic businesses `biz_0018` and `biz_0019` were not changed.
- Historical Migration 025 mappings and all financial records were not changed.

## Evidence reviewed

### Repository sources and migrations

- `database/migrations/008_accounting_foundation.sql` establishes the original accounting tables with `company_id` on ledger accounts, ledger transactions, ledger entries and journal entries.
- `database/migrations/013_financial_events_accounting_posting.sql` adds `business_id` to ledger and journal tables and creates business-scoped indexes.
- `database/migrations/018_bank_cash_accounts_reconciliation.sql` defines bank and reconciliation tables with `business_id` and persisted `ledger_account_id`.
- `database/migrations/022_production_data_integrity_rls.sql` applies forced tenant RLS using `business_id = eazinvoice_current_business_id()` to the ledger tables and business-owned operational tables.
- `database/migrations/025_accounting_authority_alignment.sql` correctly scopes authority migration and mapping tables by `business_id`.
- `apps/api/src/postgres.js` sets `app.business_id` and `app.actor_user_id` only within transaction-scoped context.
- `apps/api/src/postgres-accounting.js` continues to create and resolve many accounting rows through `company_id`; its Phase 3E.13G account-read transaction context alone does not resolve the write/read ownership mismatch.

### Live isolated PostgreSQL verification

Read-only metadata and aggregate checks established:

- All inspected ledger/accounting tables have forced RLS enabled.
- The active policy on ledger accounts, ledger transactions, ledger entries, journal entries and journal lines is the generic `business_id` policy.
- `eazinvoice_ledger_accounts`: 152 rows; 0 missing `business_id`; 152 missing `company_id`.
- `eazinvoice_ledger_transactions`: 0 rows.
- `eazinvoice_ledger_entries`: 0 rows.
- `eazinvoice_journal_entries`: 12 rows; 0 missing `business_id`; 12 missing `company_id`.
- `eazinvoice_journal_lines`: 25 rows; 0 missing `business_id`; 25 missing `company_id`.
- No mismatched non-null `business_id`/`company_id` pairs were found in the inspected ledger tables.
- `eazinvoice_bank_accounts`, bank statement tables, reconciliation matches, financial events and accounting-authority tables use `business_id` as their persisted scope.
- The retained `biz_0018` and `biz_0019` fixtures have no ledger accounts in the current database state; no new records were created.

## Confirmed root cause

The problem is not a generic PostgreSQL failure and is not evidence that RLS should be disabled. The application and database have two historical ownership columns:

1. `company_id` is the legacy accounting column introduced by the original accounting foundation.
2. `business_id` is the active tenant/RLS and financial-event ownership column introduced by later financial persistence work.

The current live rows demonstrate that the active persisted ledger ownership is `business_id`. The forced RLS policy also enforces `business_id`. The accounting writer still supplies or filters `company_id` in key paths, often leaving `business_id` unset for newly inserted rows. Such rows cannot satisfy the forced policy, which explains the live `new row violates row-level security policy for table "eazinvoice_ledger_accounts"` failure.

This is a cross-layer ownership-contract defect. It is not a Customer/Vendor defect, not a ledger-index defect, and not a reason to infer or insert historical Migration 025 mappings.

## Ownership contract to implement

| Table family | Authoritative tenant field | Required policy | Compatibility field |
|---|---|---|---|
| Ledger accounts, ledger transactions, ledger entries, journal entries and journal lines | `business_id` | Forced RLS must compare `business_id` with `app.business_id` | `company_id` retained only where legacy consumers require it |
| Financial events, bank/cash accounts, statement and reconciliation tables | `business_id` | Existing business-scoped forced RLS | `ledger_account_id` remains the persisted bank/cash identity |
| Accounting authority migrations and mappings | `business_id` | Existing business-scoped forced RLS | None |
| Business and membership/operational tables | Their existing business identity contract | Preserve table-specific policy | Do not apply a blanket column substitution |

The application must reject a missing or conflicting authorized business context. It must not fall back to owner-only or account-code lookup to bypass RLS.

## Minimal correction plan

The next explicitly authorized implementation should be narrow and auditable:

1. Update the PostgreSQL accounting write paths to persist the authorized `business_id` on every affected ledger/journal row. If legacy consumers still require `company_id`, write it only under a documented, validated business-to-company compatibility rule; do not use it as the tenant predicate.
2. Update accounting reads, joins and account-resolution predicates to use `business_id` for tenant scope. Preserve the accepted persisted bank/cash `ledger_account_id` authority.
3. Add a versioned migration only if the source/schema review proves a policy change is needed. The migration must be table-specific, preserve forced RLS, and avoid broad replacement of `business_id` with `company_id`.
4. Do not backfill or rewrite historical rows in this phase. Any legacy-data backfill requires its own manifest, transaction, before/after checks and authorization.
5. Keep `eazinvoice_rls_bypass()` limited to approved service/migration operations. It must not be used by user-facing accounting reads or posting requests.
6. Update the accounting regression tests to prove business-scoped insert/read behavior, repeated reads, unauthorized scope rejection, and preservation of legacy `company_id` compatibility where required.

## Required independent live acceptance

Before resuming Report 245 or any Expense posting, independently verify against `eazinvoice_test` and the retained `biz_0018`/`biz_0019` fixtures:

- ledger-account reads and idempotent default-account initialization for both businesses;
- successful creation of business-scoped ledger/journal rows with `business_id` populated;
- no cross-business reads, inserts or joins;
- failure when business context is missing, stale or unauthorized;
- compatibility behavior for existing rows with `business_id` and null `company_id`;
- bank/cash projection through the persisted `ledger_account_id`;
- no Expense, journal, reversal or balance mutation during the correction acceptance unless separately authorized;
- PostgreSQL evidence, not only mocked tests.

## Explicit exclusions

- No modification of Migration 025 completion state or historical mappings.
- No forced mapping for operational cash ledger `1131`.
- No database write or schema application in Phase 3E.13J.
- No new businesses or financial fixtures.
- No Expense browser posting, browser acceptance or production deployment.
- No changes to authentication, Render configuration or Android files.

## Verification limitation

This phase verified the live schema and policies read-only. It did not prove the corrected behavior because the correction has not yet been implemented or applied. The prior live RLS failure remains open until the targeted ownership correction passes independent PostgreSQL acceptance.

## Final output

- **Phase:** 3E.13J
- **RLS ownership mismatch:** Confirmed
- **Authoritative active ledger scope:** `business_id`
- **`company_id`:** Legacy compatibility field; not the active RLS predicate
- **Database writes:** None
- **Source changes:** None in this phase
- **Expense posting:** Remains blocked
- **Recommended next step:** Explicitly authorize a narrow source/migration correction, then run independent live PostgreSQL RLS acceptance
- **Historical Migration 025 issue:** Separate and unchanged

**Final verdict: CORRECTION PLAN READY — EXPLICIT IMPLEMENTATION AND TEST-DATABASE APPLICATION REQUIRED**
