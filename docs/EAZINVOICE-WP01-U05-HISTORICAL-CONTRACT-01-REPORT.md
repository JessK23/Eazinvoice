# WP01-U05 Historical Contract 01 report

Classification: `EAZINVOICE_BATCH_A3_WP01_U05_HISTORICAL_CONTRACT_01_PARTIAL`

## Controlling inputs

Desktop expanded contract: `C:\Users\Jess\Desktop\EAZINVOICE-FK-CONTRACT-EXPANDED-REVIEW.json`; verified SHA-256 `27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6`, 84,030 bytes. Its actual parsed counts are 8 present, 4 expected-absent, 40 outgoing, 32 incoming and 32 trigger roles. The original Desktop file was not modified.

R4B Gate-01 archive hash was also verified as `72BEA86208A0D4192ADD9E38A2FCFFB854A50803D39A9EA0B0934D5E8014BD65`.

## Historical declarations

`database/migrations/009_accounting_journals_and_books.sql:1–6` declares `eazinvoice_journal_lines_journal_id_fkey` as `journal_id text NOT NULL REFERENCES eazinvoice_journal_entries(id) ON DELETE CASCADE` and `eazinvoice_journal_lines_account_id_fkey` as `account_id text NOT NULL REFERENCES eazinvoice_ledger_accounts(id)`. Both are single-column text FKs, UPDATE NO ACTION, immediate and nondeferrable. Migration 009 also creates `eazinvoice_journal_lines_journal_idx` at lines 17–18 and an owner/account index at lines 20–21; these are child-side indexes, not referenced supporting unique indexes. The parent support is the referenced primary-key constraint/backing index, whose generated catalog identity remains runtime-resolved.

`database/migrations/008_accounting_foundation.sql:3–77` establishes text primary keys for ledger accounts, ledger transactions, ledger entries and journal entries, and declares company_id nullable on the accounting tables at lines 6, 30, 55 and 77. `database/migrations/013_financial_events_accounting_posting.sql:3–45` establishes the financial-event text primary key, nullable journal_id, business identifiers and journal financial-event indexes. These historical declarations do not create the composite company-scoped FKs.

## Candidate index declarations

`group-a3-02-composite-unique-targets-CANDIDATE-NOT-APPROVED.sql:16–21` declares the exact composite unique indexes: `a3_journal_entries_company_id_event_uq` on `(company_id,id,financial_event_id)`, `a3_financial_events_company_id_journal_uq` on `(company_id,id,journal_id)`, `a3_ledger_transactions_company_id_uq` on `(company_id,id)`, `a3_ledger_accounts_company_id_uq` on `(company_id,id)`, `a3_journal_entries_company_id_uq` on `(company_id,id)`, and `a3_financial_events_company_id_uq` on `(company_id,id)`. They are candidate-only; no applied-state claim is made.

`group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql:13–20` declares six ordinary `NOT VALID` company-scoped FKs and two reciprocal exact FKs at lines 19–20 with `DEFERRABLE INITIALLY DEFERRED NOT VALID`. The earlier two ordinary reciprocal candidates at lines 17–18 are separate and are not substituted for the exact three-column relationships.

`group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql:16–35` is the candidate validation register. It confirms the five relationship-supporting index identities used by the six replacement relationships and records the reciprocal deferrability flags. It remains candidate evidence, not applied history.

## Expected-absent legacy contracts

The four expected-absent names are declared as negative reconciliation expectations in `group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql:9–14`. Repository source alone establishes the candidate expectation, not actual catalog absence. No historical migration inspected here creates those four named FKs. Final absence requires a separately authorized catalog check.

## Types, nullability and collation

The historical key declarations establish `text` types for the keys above. Historical `company_id` and reciprocal references remain nullable where the migrations declare them nullable; the candidate reciprocal FKs do not authorize adding NOT NULL. Candidate index declarations omit explicit COLLATE and operator-class clauses, so the source-level expectation is the database/column default collation and PostgreSQL's default B-tree text operator class. Runtime collation OIDs, attribute numbers, generated index names for primary keys, and actual nullability require catalog verification.

## Classification

SOURCE_CONFIRMED: historical A/B declarations; candidate index key orders; candidate six/eight relationship declarations; reciprocal deferrability and NOT VALID state; text types where explicitly declared.

RUNTIME_RESOLUTION_REQUIRED: primary-key backing index OIDs/names, attribute numbers and runtime collation OIDs.

LIVE_VERIFICATION_REQUIRED: actual presence/absence, validation state, deployed constraints, indexes, triggers and dependency tuples.

No SQL, migration, database, role, grant, RLS, service or operational action occurred.
