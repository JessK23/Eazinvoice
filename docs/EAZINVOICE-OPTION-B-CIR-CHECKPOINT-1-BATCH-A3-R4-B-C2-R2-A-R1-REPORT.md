# Batch A3 R4-B C2 R2-A R1 — Posted-Event Enforcement Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_A_R1_PARTIAL`

## Corrections implemented

- Posted financial events now fail closed when `journal_id IS NULL`; pending events remain allowed.
- Posted automatic journals now fail closed when `financial_event_id IS NULL`.
- Event-side and journal-side checks use NULL-safe `IS DISTINCT FROM` status/reference comparisons.
- Stable `23514` errors identify the event-side or journal-side constraint trigger.
- Deferred checks acquire a transaction advisory lock derived from company/event/journal identity and then use row locks, providing a deterministic candidate concurrency boundary without `SECURITY DEFINER` or search-path changes.
- Unit04 no longer gates posted-event completeness on `j.automatic IS TRUE`; it separately audits posted events and posted automatic journals with missing-parent-safe left joins.
- The dedicated R2-A fixture and mutation tests were added.

## Verification

Full applicable command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
git diff --check
```

Result: 307 passed, 0 failed, 0 skipped, 0 TODO. The prior 303-test baseline is preserved; four focused R2-A tests were added.

## Remaining blockers

- PostgreSQL 17 compilation/catalog verification is not performed.
- Behavioral and two-session concurrency fixtures are source-only and unexecuted.
- Exact operator-class/collation identities and post-validation catalog checks remain incomplete.
- Broader C1/C2 requirements remain PARTIAL.

No PostgreSQL connection, SQL execution, migration, role, grant, service or production operation occurred. Stage 3 remains NO-GO.
