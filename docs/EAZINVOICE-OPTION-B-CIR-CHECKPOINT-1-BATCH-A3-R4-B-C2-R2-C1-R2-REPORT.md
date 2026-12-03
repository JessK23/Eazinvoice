# Batch A3 R2-C1-R2 — Fixture Behavioral Correction and Architecture Audit

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_C1_R2_PARTIAL`

## Corrections completed

- Deferred negative cases now execute the supplied DML and force `SET CONSTRAINTS ALL IMMEDIATE` inside the same PL/pgSQL exception subtransaction before classifying success or failure.
- The helper captures both SQLSTATE and exact `CONSTRAINT_NAME`; ambiguous NULL constraint acceptance was removed.
- The helper restores deferred mode after successful isolated failure handling.
- The manual journal now has balanced debit and credit lines and an explicit balance assertion.
- Added a bounded two-session advisory-lock/row-lock acceptance harness. It is preparation only and was not executed.
- Added offline tests for deferred-boundary ordering, exact diagnostics, manual balancing, concurrency preparation and architecture-audit evidence.
- Reconciled the historical/candidate/target layers and retained the operational persistence incompatibility as a Checkpoint 2 dependency.

## Evidence

Focused command:

```text
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js tests/a3-r2c1-r2-architecture.test.js
```

Result: 24 passed, 0 failed, 0 skipped, 0 todo.

Applicable command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
```

Result: 313 passed, 0 failed, 0 skipped, 0 todo. `git diff --check` reported no whitespace errors; existing line-ending warnings remain.

## Source/schema evidence

The fixture is explicitly target-stage only. Migration 013 supplies the historical event table at `database/migrations/013_financial_events_accounting_posting.sql:3-25`; Unit01 introduces candidate `company_id` and ownership FKs; Unit02 supplies unique targets; Unit03 supplies exact deferred reciprocal FKs and posted-event triggers. Journal currency/totals are introduced by `database/migrations/023_transactional_financial_persistence.sql:7-16`; journal-line `line_index` is introduced by `database/migrations/009_accounting_journals_and_books.sql`.

## Remaining blockers

1. The fixture has not been executed against PostgreSQL; SQL compilation, actual diagnostic names, RLS visibility and constraint behavior remain live verification requirements.
2. The current Unit03 trigger validates posted states but does not itself establish a complete immutable status-downgrade policy; this remains a source-level candidate/Checkpoint 2 review item.
3. Operational persistence in `apps/api/src/postgres-financial-sync.js:158-243` remains replacement-style and omits `company_id` from its event insert; writers were not modified.
4. Polymorphic source authority, Unit05 catalog allowlisting, C1/C2 closure requirements and Batch A2 remain incomplete.

Overall architecture alignment remains `PARTIAL`; Batch A3 remains PARTIAL; Stage 3 remains NO-GO. No PostgreSQL, SQL, migration, role, grant, service, Docker, VM, provider or production operation occurred.
