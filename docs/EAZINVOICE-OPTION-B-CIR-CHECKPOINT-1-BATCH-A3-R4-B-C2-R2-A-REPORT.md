# Batch A3 R4-B C2 R2-A — Offline Structural Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_A_PARTIAL`

## Implemented

- Added nonpartial reciprocal unique targets:
  - `a3_journal_entries_company_id_event_uq` on `(company_id,id,financial_event_id)`.
  - `a3_financial_events_company_id_journal_uq` on `(company_id,id,journal_id)`.
- Added deferred, `NOT VALID` exact reciprocal foreign keys in Unit03.
- Added deferred candidate constraint triggers on both financial events and journal entries for posted automatic-event completeness.
- Extended Unit04 with missing-parent-safe event/journal checks and posted automatic-event completeness checks.
- Added Unit06 validation statements for both reciprocal FKs.
- Extended the unique-target gate to include both reciprocal targets and generalized key cardinality checks.
- Updated the C2-01/C2-02 closure evidence and preserved the stale-free C1-R01 wording.

## Source-backed status semantics

Historical migration 013 and application persistence establish `financial_events.posting_status`, `journal_entries.status`, `journal_entries.automatic`, nullable `journal_id`/`financial_event_id`, and the event-first posting fields. The candidate trigger therefore treats only `journal.automatic IS TRUE` with `journal.status = 'posted'` as automatic posted activity; pending and manual/opening paths remain optional.

## Remaining blockers

1. PostgreSQL 17 compilation and catalog verification have not been run.
2. The dedicated R2-A acceptance fixture with all requested isolated negative cases is not yet complete.
3. Concurrency behavior and deferred-trigger acceptance remain unverified.
4. Unit05, polymorphic source authority, residual C1 closure and full integrated acceptance remain outside this package.

These are not claimed as complete or merely deferred live checks where the offline fixture/source implementation is missing.

## Offline verification

Command:

```powershell
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js
git diff --check
```

Result: 16 passed, 0 failed, 0 skipped, 0 TODO. No PostgreSQL connection, SQL execution, migration, role, grant or service operation occurred.

Batch A1 remains retained. Batch A2 and overall Batch A3 remain PARTIAL. Stage 3 remains NO-GO.
