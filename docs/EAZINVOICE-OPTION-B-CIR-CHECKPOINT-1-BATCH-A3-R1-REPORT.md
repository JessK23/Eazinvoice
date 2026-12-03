# EazInvoice CIR Checkpoint 1 — Batch A3 R1

## Classification

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R1_PARTIAL`

The eight A3 candidate units now contain executable candidate DDL/gates rather than inventory-only SELECTs, and the Batch A2 closure register now enforces an independently defined mandatory ID baseline. The result remains PARTIAL because polymorphic source authority, historical ownership mapping, PostgreSQL compilation and live behavior are unresolved; those are not being relabeled as live-only implementation completion.

## Implemented corrections

| Unit | Source | Evidence | Status |
|---|---|---|---|
| 01 | `group-a3-01-resource-ownership-preparation-CANDIDATE-NOT-APPROVED.sql` | Catalog resource loop; `financial_divergence_checks.id` corrected to `bigint`; ordered single-column PK and type checks. | Offline implemented |
| 02 | `group-a3-02-composite-unique-targets-CANDIDATE-NOT-APPROVED.sql` | Candidate company account, event-idempotency and journal-event unique definitions, preserving predicates. | Offline implemented; source compatibility pending |
| 03 | `group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql` | Candidate composite FKs for ledger entries, journal lines and financial-event/journal identity. | Offline implemented; source/catalog verification pending |
| 04 | `group-a3-04-historical-financial-integrity-audit-CANDIDATE-NOT-APPROVED.sql` | Fail-closed `DO` gate for ownership, parent lineage, cross-company joins and source-type/source-id completeness. | Offline implemented; historical execution pending |
| 05 | `group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql` | Separate legacy constraint/backing-index/replacement/relation variables, dependency-type rejection and no removal. | Offline implemented; exact legacy identities require source/live verification |
| 06 | `group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql` | Candidate `VALIDATE CONSTRAINT` statements for Unit03 constraints. | Offline implemented |
| 07 | `group-a3-07-mandatory-ownership-CANDIDATE-NOT-APPROVED.sql` | Candidate `SET NOT NULL` for company-owned resources; divergence checks excluded. | Offline implemented; historical preflight required |
| 08 | `group-a3-08-ownership-immutability-CANDIDATE-NOT-APPROVED.sql` | Candidate immutable-company function and trigger definitions. | Offline implemented; activation not authorized |

All candidate files remain outside operational migration discovery and are disabled by the A3 descriptor.

## Closure-register correction

`scripts/a2-closure-register-validator.mjs` now contains an independent immutable `REQUIRED_A2_IDS` baseline. It rejects removal/substitution of any mandatory requirement, duplicate identifiers, unsupported claims, missing evidence, and integrated or operational acceptance while A2 is PARTIAL. A3 preparation remains allowed without closing A2.

## Dependency controls

`database/design/option-b-corrected-track/batch-a3-dependencies-DRAFT.json` now declares required external gates for resource catalog, pre-uniqueness, unique-target catalog, historical audit and restrictive reconciliation. `scripts/a3-descriptor-validator.mjs` verifies exact eight core identities, artifact hashes, declared external gates, execution-disabled status, and integrated-A2 bypass rejection.

## Source-backed financial scope

The seven resources originate in migrations 008, 009, 013, 020, 023, 025 and 044. Application writers are present in `apps/api/src/postgres-accounting.js`, `postgres-accounting-event-repository.js`, `postgres-accounting-journal-poster.js`, `postgres-accounting-integrity.js`, `postgres-financial-sync.js` and `postgres-state.js`. Existing source uses historical business-scoped fields; no automatic company assignment or historical backfill was introduced. Financial divergence checks remain source-dependent rather than blindly company-owned.

Polymorphic `source_type/source_id` authority is not fully reconciled across every writer. This is an explicit offline blocker, not a deferred live-only check. No second financial recognition authority was introduced.

## Tests

Focused command:

```powershell
node --test tests/a2-closure-register.test.js tests/a3-structural.test.js tests/option-b-gate-2b-a-remediation-r1.test.js
```

Result: **12 passed, 0 failed, 0 skipped**.

Applicable command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
git diff --check
```

Result: **287 passed, 0 failed, 0 skipped, 0 todo**. The previously documented 285-test discrepancy remains documented and was not silently removed.

## Remaining blockers

- Complete source-backed polymorphic financial-source and recognition matrix.
- Independently verify exact historical constraint names and compatibility against PostgreSQL 17 catalogs.
- Execute no SQL in this phase; live compilation, historical audit, fixture behavior, and concurrency remain pending separate authorization.
- Batch A2 remains PARTIAL and blocks integrated acceptance.

Stage 3 remains NO-GO. No PostgreSQL, migration, role, grant, service or production operation was performed.
