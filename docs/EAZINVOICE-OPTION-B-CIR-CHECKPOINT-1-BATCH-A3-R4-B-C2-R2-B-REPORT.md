# Batch A3 R4-B C2 R2-B — Offline Structural Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_B_PARTIAL`

## Implemented in this pass

- Journal-side deferred enforcement now revalidates a linked posted event even when journal status is downgraded or `automatic` is changed to false.
- Unit04 rejects unknown source labels and retains missing-parent-safe read-only audits.
- Added source-backed polymorphic inventory for labels whose relation identity is established by migrations and writers; unresolved labels are explicitly recorded rather than invented.
- Unit05 now keeps independent legacy/replacement constraint, index and relation variables and compares ordered child and parent attributes independently.
- Reciprocal constraints remain included in the candidate reconciliation scope.

## Blocking source-level findings

1. The exact reciprocal FK proposal is incompatible with the approved event-first lifecycle as currently modeled: a pending event has `journal_id NULL`, but the journal-side reciprocal FK references `(company_id,id,journal_id)`. A journal inserted before the event is updated cannot satisfy a referenced unique target containing the parent NULL value under ordinary FK semantics. This requires a source-backed lifecycle decision or a different enforceable design.
2. The source inventory does not establish authoritative relation/ownership mappings for every writer label, including provider settlement and expense paths. No unsupported tables or source registries were invented.
3. Unit05 still requires PostgreSQL 17 catalog verification for OIDs, opclasses, collations, dependency tuples and historical absence semantics.
4. The R2-A fixture remains source-only and is not a complete executable behavioral corpus; two-session concurrency remains unexecuted.

## Evidence

- Source labels: `apps/api/src/accounting-service.js`.
- Historical event schema: `database/migrations/013_financial_events_accounting_posting.sql`.
- Candidate enforcement: `database/design/option-b-corrected-track/implementation/group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql`.
- Source inventory: `database/design/option-b-corrected-track/batch-a3-r2b-source-authority-inventory.json`.
- Unit05 reconciliation: `database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql`.

## Tests

Focused command:

```powershell
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js
git diff --check
```

Result: 18 passed, 0 failed, 0 skipped, 0 TODO. No PostgreSQL or SQL execution occurred. The full applicable baseline remains subject to the final package run.

Overall Batch A3 remains PARTIAL, Batch A2 remains PARTIAL, and Stage 3 remains NO-GO.
