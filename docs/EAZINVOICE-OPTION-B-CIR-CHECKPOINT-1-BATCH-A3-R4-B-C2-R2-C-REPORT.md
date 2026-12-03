# EazInvoice Option B CIR Checkpoint 1 — Batch A3 R4-B C2 R2-C

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_C_PARTIAL`

This is a repository-only offline implementation and evidence package. No PostgreSQL connection, SQL execution, migration, role, grant, service, VM, Docker, provider, or production operation was performed.

## Implemented in this closure

- Unit 05 now carries per-relationship expected `condeferrable` and `condeferred` metadata. Ordinary replacement FKs require immediate semantics; the two exact event/journal reciprocal FKs require `DEFERRABLE INITIALLY DEFERRED` semantics. The descriptor hash was updated to the actual SQL bytes.
- Added a focused negative test proving the existing R2-A event fixture is still comment-only and must not be accepted as executable behavior. This intentionally records the remaining fixture blocker rather than disguising it.
- Added a focused contract test for the per-relationship Unit 05 expectations.

## Offline evidence

Focused command:

```text
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js
```

Result: 20 passed, 0 failed, 0 skipped, 0 todo.

Applicable regression command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
```

Result: 309 passed, 0 failed, 0 skipped, 0 todo. `git diff --check` completed with no whitespace errors; existing LF/CRLF normalization warnings were reported by Git.

## Remaining source-level blockers

1. `tests/fixtures/option-b-a3-c2-r2a-posted-event.sql` remains a rollback-bounded placeholder containing scenario comments but no executable fixture statements. It cannot support the requested behavioral acceptance claims.
2. C2-03 still lacks source-backed mappings for all applicable polymorphic labels, including unresolved `provider_settlement` and `expense`; no unsupported relation was invented.
3. Unit 05 still requires full source-backed catalog dependency allowlisting and independent OID/relation/type/operator-class/collation semantics beyond the corrected deferrability contract.
4. C1-R01 through C1-R10 and C2-01 through C2-05 remain individually marked partial/open in the closure register where their evidence is incomplete.
5. Concurrency, actual PostgreSQL catalog compatibility, validation state, RLS visibility and post-validation behavior remain live/deferred requirements and are not claimed as passed here.

## Classification

The result is PARTIAL, not OFFLINE_READY. The mandatory source-level blockers above prevent integrated Batch A3 closure. Batch A1 remains accepted; Batch A2 remains PARTIAL; Batch A3 remains PARTIAL; Stage 3 remains NO-GO; migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`.

## Changed files

- `database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql`
- `database/design/option-b-corrected-track/batch-a3-dependencies-DRAFT.json`
- `tests/a3-r4b-contract.test.js`

No numbered migration, operational manifest, application writer, role, grant, RLS policy, or database object was changed.
