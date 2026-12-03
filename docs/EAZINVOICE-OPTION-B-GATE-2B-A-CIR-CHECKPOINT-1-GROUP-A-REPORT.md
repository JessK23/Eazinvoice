# EazInvoice Gate 2B-A-CIR Checkpoint 1 — Group A Structural Ownership

Status: `EAZINVOICE_OPTION_B_GATE_2B_A_CIR_CHECKPOINT_1_PARTIAL`

This is a repository-only, design/candidate result. No SQL, migration, PostgreSQL, role, grant, RLS, service or historical-data operation was executed.

## Evidence

The 40 requested identities were reconciled against the historical migration catalog and the maintained draft specification. The machine-readable individual matrix is [EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-GROUP-A-MATRIX.json](EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-GROUP-A-MATRIX.json).

Source evidence includes the historical table definitions in `database/migrations/003_core_business_tables.sql`, `012_canonical_business_identity.sql`, `013_financial_events_accounting_posting.sql`, `015_vendor_bills_purchase_accounting.sql`, `016_credit_notes_vendor_credits_reversals.sql`, `017_payment_reversals_refunds_settlement.sql`, `018_bank_cash_accounts_reconciliation.sql`, `019_india_gst_tds_compliance_integrity.sql`, `020_accounting_periods_balance_sheet_readiness.sql`, `021_year_end_close_retained_earnings_roll_forward.sql`, and `023_transactional_financial_persistence.sql`. Candidate-only resources are evidenced only under `database/design/option-b-corrected-track/implementation/` and remain non-operational.

## Measurements

| Measure | Result |
|---|---:|
| Group A resources required/reviewed | 40 / 40 |
| Direct structural dispositions resolved | 12 |
| Structural dispositions unresolved | 28 |
| Required ownership columns represented for resolved rows | 12 / 12 (`business_id`, `company_id`) |
| Required composite unique keys specified for resolved rows | 12 / 12 (`company_id`, `id`) |
| Required composite foreign keys specified | 3 relationships (invoice/customer; allocation/payment; allocation/invoice) |
| Immutability mechanisms specified for resolved rows | 12 / 12, candidate trigger only |
| Historical audit activation | 0 / 40; deferred and not executed |
| Final enforcement activation | 0 / 40; deferred and not executed |

The 12 resolved rows are customers, vendors, invoices, payments, payment allocations, purchase orders, accounting periods, ledger accounts, ledger entries, ledger transactions, journal entries and journal lines. Their source definitions prove both ownership columns; this does not prove historical data is populated or valid.

The remaining 28 include invoice/purchase line children, refunds/credits/reversals, financial-event and compliance resources, year-end/opening-balance resources, bank resources, and candidate-only resources. They either lack a source-proven `company_id`, lack a source-proven parent relationship, or exist only in non-approved candidate SQL. They remain fail-closed as `transition-dependent`.

## Generated candidate units

The generator produced the five existing non-approved units under `database/design/option-b-corrected-track/generated/`. They remain outside numbered migrations and executable discovery. The validator continues to reject incomplete ownership dispositions and missing composite coverage; this is expected and required.

## Blockers

1. The 28 unresolved Group A resources require explicit structural ownership decisions or source-backed inherited ownership relationships.
2. Historical mapping, population, duplicate/orphan checks and constraint validation remain unperformed.
3. Candidate-only resources must not be treated as implemented schema.
4. RLS/FORCE RLS activation and live PostgreSQL verification remain separately gated.

## Verification

`node --check scripts/option-b-generate-ownership-candidates.mjs` passed. The focused offline suite passed 130/130 with no failures, skips or TODOs. `git diff --check` passed apart from pre-existing line-ending warnings. No operational migration manifest or numbered migration was modified.

Overall Checkpoint 1 remains PARTIAL; Groups B–G and Checkpoint 2 were not started.
