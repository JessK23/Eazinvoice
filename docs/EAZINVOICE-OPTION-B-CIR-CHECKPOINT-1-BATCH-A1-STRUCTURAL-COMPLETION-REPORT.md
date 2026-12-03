# Batch A1 Structural Completion and Deterministic Inventory

## Status

`EAZINVOICE_OPTION_B_GATE_2B_A_CIR_CHECKPOINT_1_PARTIAL`

The candidate SQL was strengthened offline, but no claim of deployed schema correctness is made. Candidate files remain `CANDIDATE-NOT-APPROVED` and are not in the operational migration manifest.

## Source-backed inventory

| Requirement | Source-backed result | Evidence | Live requirement |
|---|---|---|---|
| 8 resource identities | 8 named in Units 01/04 | `group-a1-01...sql`, `group-a1-04...sql` | `to_regclass` catalog check |
| 16 ownership columns | 16 `company_id`/`business_id` additions/checks | Unit 01 | column/type catalog check |
| Primary keys | `id` for six resources; `line_id` for item resources | `database/migrations/003_core_business_tables.sql:49-178` | `pg_index` check |
| 8 canonical FKs | 8 `(...company_id,business_id)` definitions | Unit 03 | `pg_constraint` check |
| 8 financial FKs | 8 relationship definitions | Unit 03 | `pg_constraint` check |
| 6 composite unique targets | 5 company-specific indexes plus historical replacement target | Units 02/05 | index definition check |
| 5 duplicate audits | 5 grouped duplicate queries | Unit 04 | audit result must be zero |
| 16 validation statements | 17 source statements currently present | Unit 06 | each constraint must exist and be `convalidated` |
| 16 ownership enforcement statements | 16 `SET NOT NULL` statements | Unit 07 | column nullability check |
| Ownership immutability | Function and trigger attachments | Unit 08 | `pg_proc`/`pg_trigger` check |
| Historical uniqueness replacement | Guarded replacement block | Unit 05 | exact catalog/dependency verification |

## Changes made

Unit 04 now includes actual-table invalid-canonical-company and company/business mismatch audits for all eight resources. No placeholder tables or label-only audits were added. The positive parser corpus remains a limited parser fixture and is not treated as structural proof.

## Offline acceptance

The focused SQL mutation suite remains the supplementary parser check. Future acceptance must compile these candidate units against PostgreSQL 17, inspect exact catalog objects, and execute read-only historical audits before any activation step. No PostgreSQL connection or SQL execution occurred in this phase.

## Remaining blockers

Historical mapping, data population, constraint validation, ownership immutability activation, exact company composite uniqueness, application compatibility, and live catalog verification remain pending. Migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`; Stage 3 remains NO-GO.
