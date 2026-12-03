# EazInvoice Batch A3 R4-A — Financial Authority Discovery

## Classification

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_A_PARTIAL`

This is repository-only discovery and contract preparation. No PostgreSQL connection, SQL execution, migration, historical audit, data correction, role/grant change or service operation occurred.

## Confirmed source evidence

| Finding | Evidence |
|---|---|
| Historical ledger and journal schema | `database/migrations/008_accounting_foundation.sql:3-91`, `009_accounting_journals_and_books.sql:1-24` |
| Business-scoped financial-event model | `database/migrations/013_financial_events_accounting_posting.sql:3-44` |
| Platform divergence evidence and historical journal uniqueness | `database/migrations/023_transactional_financial_persistence.sql:47-98` |
| Financial writers | `apps/api/src/accounting-service.js:175-1078` |
| Reporting/reconciliation readers | `apps/api/src/financial-reporting-service.js:1091-1221` |
| PostgreSQL synchronization writers | `apps/api/src/postgres-financial-sync.js:162-419` |

Observed source literals include `invoice`, `payment`, `payment_allocation`, `payment_allocation_reversal`, `customer_payment_reversal`, `customer_refund`, `vendor_bill`, `vendor_payment`, `vendor_payment_reversal`, `vendor_refund`, `sales_credit_note`, `vendor_credit`, `expense`, `expense_reversal` and `provider_settlement`.

## Material conclusions

1. The current source has multiple financial writer/reader paths. It does not yet provide sufficient evidence to declare one authoritative financial-event or journal authority for every source type.
2. Historical migration 013 uses `business_id`; corrected company ownership therefore requires explicit forward preparation and historical exception handling. `business_id` and `company_id` are not interchangeable.
3. `financial_divergence_checks.id` is platform evidence with bigint identity under migration 023 and should not be forced into company ownership.
4. The R3 candidate’s four composite company/id targets and five composite financial FKs remain unaccepted candidate evidence. R4-A preserves their definitions and records required sequencing; it does not accept or execute them.
5. Reciprocal financial-event/journal references are not yet safe to make mutually mandatory because writer ordering must be established first.

## Unresolved owner decisions

- Event-first, journal-first, or one controlled posting transaction for event/journal ordering.
- Which source is authoritative for posting identity when application accounting, PostgreSQL synchronization and reporting/reconciliation paths overlap.
- Whether future fixture adaptation should directly use historical migration-008 columns or an explicitly approved compatibility projection.

The recommended direction is a single controlled posting authority with idempotency bound to source type/source ID and explicit corrective lineage, while preserving existing FIN-01–FIN-27 requirements. This recommendation requires owner approval and is not implemented here.

## Validation and tests

The machine-readable contract contains stable IDs, source evidence, resources, unique targets, relationships, dependency graph, source types, audit requirements, scenarios and unresolved decisions. Its validator rejects missing resources, missing compatible targets, cycles, bad ordering, missing authority evidence and contradictory company uniqueness. New tests are in `tests/a3-r4a-contract.test.js`.

R3 candidate SQL, R3 acceptance fixture, operational manifests and Batch A2 closure material remain unchanged. Batch A2 remains PARTIAL; migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`; Stage 3 remains NO-GO.
