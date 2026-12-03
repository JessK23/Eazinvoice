# Batch A1 Outstanding Correction Evidence

Status: `EAZINVOICE_OPTION_B_GATE_2B_A_CIR_CHECKPOINT_1_PARTIAL`

All changes are candidate design SQL only. No numbered migration, operational manifest, database, role, grant, RLS policy, service, or application runtime was changed.

| Correction | File | Previous defective behavior | Corrected behavior | Source location | Previous SHA-256 | New SHA-256 | Targeted evidence | Status |
|---|---|---|---|---|---|---|---|---|
| Unit 01 type compatibility | `database/design/option-b-corrected-track/implementation/group-a1-01-ownership-preparation-CANDIDATE-NOT-APPROVED.sql` | Checked only ownership columns and primary-key names. | Adds a catalog-driven `DO` check for all eight child-to-parent relationship column types. | Final `DO` block | `4BD98B62C36767DF936C84C41B5A7F8A59A1AFD72D329B9533D68838C9E89840` | `E79C8D59CCAA769A4A270093FFE342428120DA6F61530D520C882D4545184980` | Candidate hash and Batch A1 tests pass. | Completed offline |
| Unit 04 orphan audits | `.../group-a1-04-historical-integrity-audits-CANDIDATE-NOT-APPROVED.sql` | Inner joins concealed missing nullable references and cross-company parents. | Uses `LEFT JOIN`, requires non-null references, and matches both company and business identities. | `payment_invoice_orphan_or_cross_company`, `allocation_reversal_orphan_or_cross_company` | `87396287CD42CFD403D667B20A940B49C9D71D928B3F929A7506DA0994307EA2` | `E0EF0C0E56B0584C6F0BD838AF714E47A8F415351C3A8F281228B6A82616EB0B` | Candidate hash and offline suite pass. | Completed offline |
| Unit 04 duplicate predicates | Same Unit 04 file | Invoice/PO audits did not exactly match index predicates. | All five audits now match index null/empty semantics; allocation idempotency explicitly excludes null. | Final five duplicate queries | Same as above | Same as above | Offline source and hash tests pass. | Completed offline |
| Unit 05 dependency inspection | `.../group-a1-05-uniqueness-reconciliation-CANDIDATE-NOT-APPROVED.sql` | Used broad table-level dependency counting. | Inspects historical constraint `conindid`, supporting index dependencies, `classid`, object identity and dependency type; replacement remains verified before restrictive removal. | Historical replacement `DO` block | `88C9342021444B750C5E67851F692C22C79CF40BF831FD660B69A1E46119AF79` | `A2D27EF171A750818BF8740D8C0EF81B9216E0C3300C124B1541676E4548BDF2` | Candidate hash and offline suite pass. | Completed offline |

## Object checklist and acceptance candidates

The eight resources, 16 ownership columns, 16 candidate relationship constraints, five duplicate audits, 16 validation requirements, 16 mandatory ownership requirements and eight immutability attachments are enumerated by Units 01–08 and the dependency descriptor. Actual deployed object existence, `convalidated`, index readiness, historical data results and enforcement remain live-only facts.

Future disposable PostgreSQL tests are prepared as non-executable candidates: compile each unit; inspect `pg_attribute`, `pg_index`, `pg_constraint`, `pg_depend`, `pg_class`, `pg_trigger` and `pg_proc`; run Unit 04 read-only audits; then test same-company success, cross-company rejection, missing-parent rejection, nullable optional references, duplicate rejection, ownership mutation rejection, rollback and failed activation. No candidate is registered in the migration runner.

## Regression

Focused command:

```text
node --test tests/option-b-gate-2b-a-batch-a1.test.js tests/option-b-phase-2b7.test.js tests/option-b-gate-2b-a-sql-mutation.test.js
```

Result: 46 passed, 0 failed. The applicable broader offline command remains the previously used Batch A1/Phase 2B test selection; no PostgreSQL connection or SQL execution was performed.

## Remaining status

Source corrections: Completed offline. Canonical schema evidence and dependency hashes: Completed offline. Historical mapping, data compatibility, SQL compilation, catalog verification and behavioral enforcement: Blocked pending separately authorized disposable PostgreSQL acceptance. Stage 3 remains NO-GO.
