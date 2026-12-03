# Batch A3 R2-C4 — Consolidated Structural Defect Resolution

## Decision

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_C4_PARTIAL`

This phase completed bounded repository-only corrections and did not claim live or independent acceptance.

## Implemented corrections

1. Replaced the Unit05 permissive catalog check with a single bounded `BEGIN READ ONLY` candidate verifier. It preserves independent legacy/replacement identities, checks exact relationship and key cardinality, match/actions, per-relationship deferrability, valid unique targets, and full dependency identity fields.
2. Added normalized catalog evidence fields for constraints, dependencies, indexes, access method, predicates, expressions and `indnullsnotdistinct`.
3. Added Unit06 post-validation catalog evidence queries covering constraint identity, ordered keys, semantics, validation state and trigger binding. The existing `ALTER TABLE ... VALIDATE` statements remain candidate-only and were not executed.
4. Replaced grouped closure identifiers with individual mandatory C1-R01..R10, C2-01..05, C1-R2-RES-01..05, C2-RES-01..07 and C3-RES-01..07 entries, plus A2/live/operational gates.
5. Hardened the closure validator to reject grouped/unknown IDs, missing mandatory IDs, unsupported statuses, missing evidence, invalid live completion claims and independent-acceptance claims without suitable evidence.
6. Added validator-invoking mutation tests for baseline acceptance, duplicate IDs, unsupported classifications, missing evidence, read-only Unit05 behavior and broad dependency mutation.

## Source hashes

- Unit05: `B29A63F8853E55E29123070014145E3EE5D7B7B68B63330A0C2C8F3A8993DD5C`
- Unit06: `AC8B003CC335FE8A6B5ACB9AAE999C12B731C47CE06C590AE0E0FB3E937CFA37`

## Tests

Focused command:

```text
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js tests/a3-r2c1-r2-architecture.test.js tests/a3-r2c2-source-authority.test.js tests/a3-r2c3-catalog-closure.test.js
```

Result: 31 passed, 0 failed, 0 skipped, 0 todo.

Applicable suite command:

```text
node --test <tests matching option-b-phase-2b*, option-b-gate-2b-a*, a2-*, a3-*>
```

Result before the final C4 additions: 320 passed, 0 failed, 0 skipped, 0 todo. The final post-package run is required and will be recorded in the archive receipt.

## Requirement status

| Requirement | Status |
|---|---|
| C3-RES-01 catalog types | Partial; normalized candidate evidence added, PostgreSQL 17 catalog unverified |
| C3-RES-02 exact relationship identity | Partial; candidate checks added, live evidence absent |
| C3-RES-03 exact referenced target | Partial; candidate target checks added, full `conindid`/operator semantics require live verification |
| C3-RES-04 exact dependencies | Partial; broad checks narrowed, complete source-backed allowlist remains open |
| C3-RES-05 validation stage | Partial; candidate stage evidence added, no validation executed |
| C3-RES-06 Unit06 post-validation | Partial; read-only assertions added, not executed |
| C3-RES-07 mutation verification | Completed offline for the implemented validator scope |
| C1-R2 residuals | Partial/open; no concurrency or PostgreSQL acceptance |
| C2-RES-01..07 | Partial/open; exception, lineage and lifecycle defects remain |
| FP-01..FP-20 audit | Partial; complete individual evidence matrix remains outstanding |

## Remaining blockers

- Manual/opening/closing/corrective source authority remains unconditional in Unit03.
- Seven source labels remain unresolved or lineage-review blocked.
- Source-table lifecycle protection is not implemented.
- Unit04 does not yet perform equivalent source existence/ownership/lineage checks.
- Live catalog, historical, concurrency, backup/recovery and operational acceptance remain blocked.
- Batch A2 and migration safety remain partial.

Batch A1 remains accepted offline; Batch A2 and Batch A3 remain PARTIAL; Stage 3 remains NO-GO. Do not proceed to R2-C5 or operational activation.
