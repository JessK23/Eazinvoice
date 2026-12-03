# A2-R3.2R Deliverable 2 R3-A R2 — surgical closure

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_R3_A_R2_PARTIAL`

## Corrections implemented

1. Restored `a2r_refund_exact_reservation_identity_fk` in Stage E. Stage E now contains 23 `ADD CONSTRAINT` statements; Stage A contains 18 column statements and Stage C contains 7 unique-index statements.
2. Replaced Stage B global column-name checks with explicit table/column/type/generated-column catalog checks and exact ordered primary-key checks for the four candidate resources. Stage C indexes are not required by Stage B.
3. Added the unresolved `pre-uniqueness-historical-audit` gate to Stage C and amended Unit09 dependencies. Both descriptors retain the D → E → Unit09/Unit03 order, explicit external declarations and execution-disabled status. Frozen combined SQL is marked `frozen-source-evidence-only` and `authoritative:false`.
4. Added bounded preservation and graph negative tests, including omitted-FK rejection, per-descriptor external validation, missing prerequisites, cycles, missing artifacts, hash mismatches and frozen-source activation checks.

## Evidence

Preserved frozen source SHA-256: `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`.

Updated Stage B SHA-256: `58724B7C149E7BB51486E193A767320BD293F7B7E84FFEE6756D2823453ED166`.

Updated Stage E SHA-256: `CB03E1EB6EC680B58523C005774040B3C8624E94654F37D7BE906D2E703463A1`.

The statement inventory is `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A2-R3-2R-R2-STATEMENT-PRESERVATION.json`. It records the 18/7/23 bounded comparison and source/staged line groups. No general SQL parser or PostgreSQL execution was used.

## Tests

Focused command:

`node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-r2.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-staged-dependencies.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-catalog.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-structural.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-payment.test.js`

Result: **24 passed, 0 failed, 0 skipped, 0 todo**.

Applicable regression command:

`node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-r2.test.js <all tests matching option-b-phase-2b[1-7], option-b-gate-2b-a.* and option-b-gate-2b-a-remediation-r[1-4].*>`

Result: **252 passed, 0 failed, 0 skipped, 0 todo**. Node syntax check and `git diff --check` passed; only pre-existing line-ending warnings were reported.

## Remaining status

Implemented: staged SQL separation, exact Stage B source contract, restored FK, dependency gates, preservation tests and graph rejection tests.

Partial/blocking: actual PostgreSQL catalog behavior, historical duplicate audit implementation, R3-B exact operator-class/collation/provider-predicate/duplicate verification, Deliverable 3 behavior, live acceptance and migration activation. No SQL, migration, database or service operation occurred. Stage 3 remains NO-GO.
