# Batch A3 R2-C3 — Catalog and Dependency Reconciliation

## Decision

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_C3_PARTIAL`

Repository-only candidate work is complete for the bounded Unit05 correction and cumulative closure accounting. No PostgreSQL connection, SQL execution, migration, historical audit, role/grant change, service start, or operational activation occurred.

## Unit05 correction

`database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql` now:

- starts one bounded `BEGIN READ ONLY` transaction;
- keeps independent legacy and replacement constraint identities;
- checks exact child/parent relation identity, key cardinality, match type and update/delete actions;
- checks per-relationship deferrability and initially-deferred state;
- checks valid, ready, unique, non-expression, non-partial referenced targets;
- rejects unexpected dependency tuples using class/object/subobject and reference identity fields;
- emits normalized catalog evidence including constraint, dependency, index, access-method, predicate, expression and NULLS NOT DISTINCT fields;
- contains no `ALTER`, `DROP`, `CASCADE`, or other catalog mutation.

Unit05 SHA-256: `B29A63F8853E55E29123070014145E3EE5D7B7B68B63330A0C2C8F3A8993DD5C`.

The SQL remains candidate-only and still requires live catalog verification. Its target-index comparison is intentionally bounded to the available offline contract; exact operator-class, collation, ordering-option and full dependency allowlist acceptance remain live requirements.

## Cumulative closure

Created:

- `docs/EAZINVOICE-BATCH-A3-CUMULATIVE-ARCHITECTURE-CLOSURE-REGISTER.md`
- `docs/EAZINVOICE-BATCH-A3-CUMULATIVE-ARCHITECTURE-CLOSURE-REGISTER.json`
- `scripts/a3-closure-register-validator.mjs`
- `tests/a3-r2c3-catalog-closure.test.js`

The register retains C1-R01..R10, C2-01..05, R2-C1 residuals, R2-C2 residuals, Batch A2 blockers and live/operational dependencies. It does not close any live requirement.

## Offline tests

Focused command:

```text
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js tests/a3-r2c1-r2-architecture.test.js tests/a3-r2c2-source-authority.test.js tests/a3-r2c3-catalog-closure.test.js
```

Result: **31 passed, 0 failed, 0 skipped, 0 todo**.

Applicable suite command:

```text
node --test <tests matching option-b-phase-2b*, option-b-gate-2b-a*, a2-*, a3-*>
```

Result: **320 passed, 0 failed, 0 skipped, 0 todo**.

`git diff --check` was run; only pre-existing line-ending warnings were reported.

## Retained residual classifications

| Area | Classification |
|---|---|
| R2-C1 posting and downgrade controls | Partial; offline evidence preserved, live behavior/concurrency unverified |
| R2-C2 source authority | Partial; seven application labels remain unresolved or lineage-review blocked |
| C2-RES-01 exception authority | Open; manual/opening/closing/corrective remain unconditional in Unit03 |
| C2-RES-02 lineage | Open; source contract exceeds implemented checks |
| C2-RES-03 lifecycle | Open; no source-table lifecycle protection established |
| C2-RES-04 historical consistency | Open; Unit04 does not yet mirror preventive lineage checks |
| C2-RES-05 labels | Partial; unresolved labels remain fail-closed |
| C2-RES-06 fixtures | Partial; fixtures prepared, not executed |
| C2-RES-07 process audit | Partial; complete FP-01..FP-20 evidence package remains outstanding |
| Unit05 | Partial; offline candidate corrected, live catalog and full normalized comparisons remain outstanding |

## Architecture review position

The historical, candidate and target layers remain distinct. Existing source resolution and posted-event controls are preserved, but they are not promoted to complete financial-process acceptance. Inter-company commercial authorization remains separate from cross-company ledger/source visibility. Batch A1 remains accepted offline; Batch A2 and Batch A3 remain PARTIAL; migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`.

## Remaining blockers

1. Independent review of the complete architecture evidence package and FIN-01..FIN-32 mapping.
2. Live PostgreSQL 17 catalog evidence for Unit05/Unit06 and all relevant A1/A2/A3 objects.
3. Historical source and ownership audit, with no automatic repair.
4. Resolution of the seven unresolved financial source classifications.
5. Separate-session concurrency and pool-cleanup acceptance.
6. Backup restoration/recovery evidence and migration-safety approval.

Do not proceed to R2-C4, Batch A4/A5, Checkpoint 2, migrations, or operational activation.
