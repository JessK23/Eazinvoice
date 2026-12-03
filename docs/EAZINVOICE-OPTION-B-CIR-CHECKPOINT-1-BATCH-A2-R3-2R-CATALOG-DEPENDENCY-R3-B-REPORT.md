# A2-R3.2R Deliverable 2 R3-B — catalog and dependency closure

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_R3_B_PARTIAL`

## Implemented offline

- Stage B now uses an explicit table/column/type inventory, relation identity, generated-column status and exact generated-column catalog presence checks. It does not require Stage C indexes or final ownership nullability.
- Stage D now checks exact ordered key attributes, key/total counts, relation type, unique/valid/ready/immediate state, `indnullsnotdistinct`, access method, ordered operator-class identities, ordered collations, expression state and the provider predicate.
- Duplicate-equivalent detection now covers all listed A2 targets using material catalog properties rather than index names alone. No index is changed or removed.
- Both descriptors now require the pre-uniqueness gate for Unit02 and Stage C, require amended Unit09 before Unit03, validate independent external dependencies and classify the frozen combined source consistently as evidence-only.
- Reusable validators cover all 48 staged statements and actual descriptor graphs, with mutation tests for omissions, material edits, duplicates, missing edges, undeclared dependencies, cycles, missing artifacts, hash changes and frozen-source activation.

## Preservation

The frozen combined source and Stage A/C/E SQL were not redesigned. The Stage E restored FK remains present. Statement preservation is bounded and reports 18 Stage A, 7 Stage C and 23 Stage E statements, total 48.

## Tests

Focused command:

`node --test tests/option-b-gate-2b-a-batch-a2-r3-b.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-r2.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-staged-dependencies.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-catalog.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-structural.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-payment.test.js`

Result: **43 passed, 0 failed, 0 skipped, 0 todo**.

Static catalog scenarios cover wrong generated expression, unexpected generated column, wrong type/relation/PK, operator class, collation, null semantics, immediate state, provider predicate, expressions, missing indexes and equivalent/materially different duplicates. These are source assertions and nonexecuted acceptance scenarios, not live PostgreSQL evidence.

Applicable full offline suite must remain separate from live acceptance. No PostgreSQL connection, SQL execution, migration, role, grant, RLS or service operation occurred. `git diff --check` and Node syntax checks pass, subject to pre-existing line-ending warnings.

## Remaining gates

Historical pre-uniqueness audits, actual PostgreSQL catalog compilation and enforcement, live duplicate evidence, restrictive uniqueness reconciliation, Deliverable 3 behavior, and operational activation remain BLOCKED/DEFERRED. R3-B is source-ready but not operationally approved; Stage 3 remains NO-GO.
