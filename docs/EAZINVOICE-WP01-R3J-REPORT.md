# EazInvoice WP01-R3J — Direct Unit06 Control-Flow Correction

Status: `EAZINVOICE_BATCH_A3_WP01_R3J_UNIT06_OFFLINE_READY`

Unit06 now uses one two-phase PL/pgSQL control flow. Phase 1 asserts all 20 relationships with `expected_validated=false` and executes exactly 20 bounded validation operations. Phase 2 re-runs the same relationship loop with `expected_validated=true`. The former name-only post-validation block was removed. The unconditional execution lockout remains before validation.

The trigger lookup remains relation-bound and checks the associated constraint relation. The source validator now requires canonical, Unit01, Unit02, Unit03 and historical inputs, plus phase-loop structure and all 20 phase-one operations. Focused mutation coverage includes lockout removal, child-attribute removal, weakened post-validation, phase count/state changes, validation placement, source-input mutations and trigger association changes.

Results: focused tests **6 passed, 0 failed**; applicable suite **323 passed, 0 failed**; `git diff --check` passed with existing line-ending warnings. No PostgreSQL connection, SQL execution, migration, service, VM or production operation occurred.

Live-only requirements remain: generated FK-trigger identities, deployed OIDs/catalog values, historical data and ledger state. Overall WP01 remains PARTIAL and Stage 3 remains NO-GO.
