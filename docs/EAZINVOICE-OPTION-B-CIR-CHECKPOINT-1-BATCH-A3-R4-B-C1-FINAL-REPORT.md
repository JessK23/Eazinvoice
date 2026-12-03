# Batch A3 R4-B C1 Final Closure

## Classification

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C1_OFFLINE_READY`

This classification is limited to the authorized C1 repository implementation. It is not PostgreSQL acceptance, migration authorization or overall Batch A3 acceptance.

## Completed C1 enforcement

| Requirement | Source evidence | Offline evidence |
|---|---|---|
| Canonical company prerequisite | `group-a3-gate-canonical-company-catalog...sql:3-8` | `tests/a3-r4b-contract.test.js` prerequisite coverage |
| Historical resource preflight | `group-a3-gate-historical-resource-preflight...sql:3-14` | A3 structural validator tests |
| Six company FKs | Unit 01 ownership SQL:5-16 | C1 ownership regression |
| Six company/business parent FKs | Unit 01 ownership SQL:11-16 | C1 ownership regression |
| Corresponding validation | Unit 06 validation SQL:10-26 | C1 ownership regression |
| Exact owning relation/immediate index checks | unique-target gate SQL:8-15 | C1 catalog regression |
| Supplemental prerequisite graph | descriptor JSON gate metadata; validator supplemental-edge traversal | descriptor/cycle tests |
| Ownership audit foundation | Unit 04 SQL:6-15 plus retained lineage checks | existing A3 suite |
| Schema-faithful fixture | `tests/fixtures/option-b-a3-r4b-c1-foundation.sql:1-25` | fixture source regression |

The canonical company candidate remains unchanged and is referenced as a prerequisite; no schema candidate was duplicated or activated.

## Regression command and result

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
git diff --check
```

Result: **303 passed, 0 failed, 0 skipped, 0 todo**. No SQL or PostgreSQL operation was performed.

## Preserved C2 register

Exact reciprocal event/journal lineage, posted-event completeness, polymorphic source enforcement, full Unit 05 catalog attribute/parent/dependency reconciliation, and complete event-first behavioral fixture remain C2 requirements. They were not implemented here.

## Deferred verification

Actual PostgreSQL compilation, catalog compatibility, historical ownership/data verification and behavioral acceptance remain separately required. Batch A3 overall remains PARTIAL; Batch A2 remains PARTIAL; Stage 3 remains NO-GO.
