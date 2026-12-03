# A2-R3.2R Deliverable 2 R3-A — staged SQL and dependency sequencing

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_R3_A_PARTIAL`

## Completed offline

The frozen combined financial source was preserved unchanged at `database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql` (accepted baseline hash `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`). New candidate-only stages are A column preparation, B resource/column catalog prerequisites, C unique targets, existing D catalog verification, and E dependent financial constraints. The combined source is evidence-only and is not an authoritative execution unit.

The authoritative dependency descriptors now register the staged artifacts and require A → B → C → D → E. Unit 03 depends on E; the descriptors preserve design-only/execution-disabled status. The object inventory is `database/design/option-b-corrected-track/implementation/group-a2-r3-2r-stage-object-dependencies.json`.

## Evidence and limitations

The staged files preserve the corresponding frozen statement groups: A source lines 5–9, 23–29, 46–51 and 71; C source lines 30–34, 52 and 76; E source lines 35–43, 54 and 58–73. No PostgreSQL execution occurred. The frozen Unit 04 historical audit was not modified; a separate pre-uniqueness audit representation remains required because the frozen unit is downstream of structural work.

R3-B remains open: exact operator classes, collations, all-target duplicate-definition detection, PostgreSQL-compatible provider predicate semantics, canonical/A1 target verification and stronger requirement-level catalog tests. Deliverable 3 behavioral acceptance also remains open.

## Offline validation

Focused command: `node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-staged-dependencies.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-catalog.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-structural.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-payment.test.js`.

The tests verify real file hashes, internal/external dependency resolution, cycle rejection, mandatory C→D→E sequencing, frozen-source exclusion and descriptor consistency. Focused result: **19 passed, 0 failed, 0 skipped, 0 todo**. `node --check tests/option-b-gate-2b-a-batch-a2-r3-2r-staged-dependencies.test.js` passed and `git diff --check` passed with only pre-existing line-ending warnings. This is source preparation only; execution remains disabled and Stage 3 remains NO-GO.
