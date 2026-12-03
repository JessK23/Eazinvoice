# AUTH-RECOVERY-03 — Migration 025 Compatibility Assessment

Status: `AUTH-RECOVERY-03 PARTIAL — ADDITIONAL COMPATIBILITY EVIDENCE REQUIRED`

## Executive summary

The configured target is the local PostgreSQL database `localhost/eazinvoice`, not a disposable KYC database. Read-only inspection found migration 024 applied and migration 025 absent. The API startup guard is therefore behaving as designed.

Migration 025 is structurally non-destructive, but applying it to this existing database still requires explicit authorization because it introduces accounting-authority tables and is part of the accounting authorization boundary.

## Migration 025 operations

The SQL:

- Adds nullable `account_role` and `balance_sheet_category` columns to `eazinvoice_ledger_accounts` with `IF NOT EXISTS`.
- Creates `eazinvoice_accounting_authority_migrations`.
- Creates `eazinvoice_accounting_authority_mappings` with a foreign key to the migration table.
- Adds indexes and enables/forces RLS on both new tables.
- Creates tenant-isolation policies using the existing `eazinvoice_rls_bypass()` and `eazinvoice_current_business_id()` functions.
- Inserts the migration marker with `ON CONFLICT DO NOTHING`.

No `DELETE`, `TRUNCATE`, destructive drop, data backfill or existing-record transformation is present in the migration. The new authority tables are initially empty.

## Existing database evidence

Read-only results:

- `024_document_registry_foundation`: present.
- `025_accounting_authority_alignment`: absent.
- `eazinvoice_ledger_accounts`: present, 0 rows; both target columns already exist.
- Users: 38.
- Businesses: 38.
- Team memberships: 1.
- Journal entries, journal lines and financial events: 0 rows.
- Subscriptions: 2.
- Required RLS helper functions: present.

The account/ownership data was not modified. The earlier administrator account remains active and verified, owns one business, has no membership row and is not marked platform-admin.

## Compatibility assessment

The SQL is syntactically and structurally compatible with the inspected schema. However, the absence of ledger rows and authority mapping rows means this audit does not prove that the accounting-authority workflow is complete for existing businesses. Migration 025 only creates the authority ledger; it does not perform the per-business authority alignment required by later accounting code.

A disposable representative rehearsal was not executed because no sanitized accounting fixture was authorized for this phase. Applying 025 to the existing database remains unapproved.

## Startup options

1. Apply migration 025 through the approved migration runner after an explicit database-change approval and a controlled backup/recovery plan.
2. Use a separately provisioned disposable/development database with the complete required migration chain for local API testing.
3. Do not bypass the startup guard or falsify the migration ledger.

Starting the current API against migration 024 is not supported by the current application version.

## Exact files changed

- `.env` — local storage selector is now `EAZINVOICE_STORAGE=postgres`.
- `apps/api/src/postgres-identity-repository.js`, `apps/api/src/index.js`, `apps/api/src/server.js` — authoritative PostgreSQL email lookup integration from AUTH-RECOVERY-02.
- `scripts/auth-recovery-03-readonly.mjs` — read-only migration/schema/data audit.
- This report.

## Safety confirmation

Migration 025 was not executed. Migration history, users, businesses, memberships, ledgers, subscriptions and financial records were not modified. No production deployment or KYC change was made.

Recommended next step: obtain explicit approval for a disposable rehearsal or a controlled migration-025 application plan. Do not apply it to the existing database based solely on this report.
