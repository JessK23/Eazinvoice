# EazInvoice Option B CIR Checkpoint 1 — Batch A3 R3

## Status

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R3_PARTIAL`

This is an offline source implementation and evidence package. No PostgreSQL connection, SQL execution, migration, role/grant change, service start, historical audit, mapping or backfill was performed. Stage 3 remains NO-GO and Batch A2 remains PARTIAL.

## Corrections completed

| Area | Evidence | Result |
|---|---|---|
| Resource catalog gate | `database/design/option-b-corrected-track/implementation/group-a3-gate-resource-column-catalog-CANDIDATE-NOT-APPROVED.sql:3-14` | Executable fail-closed DO checks for seven relations, exact single-column PK names/types, and company columns on company-owned resources. |
| Pre-uniqueness gate | `.../group-a3-gate-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql:3-9` | Rejects null company ownership and duplicate account, idempotency and journal-event keys before candidate uniqueness. |
| Unique-target gate | `.../group-a3-gate-unique-target-catalog-CANDIDATE-NOT-APPROVED.sql:3-15` | Verifies exact two-column unique, valid, ready, immediate, predicate-free targets and ordered attributes. |
| Unit 04 audit | `.../group-a3-04-historical-financial-integrity-audit-CANDIDATE-NOT-APPROVED.sql:6-15` | Corrected null-owner predicates and retained lineage/source-pair fail-closed audits. |
| Unit 05 reconciliation | `.../group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql:9-22` | Resolves replacement FKs through `pg_constraint`; checks child/parent OIDs, key arrays, match/update/delete behavior, deferrability, validation and exact dependency identity. No removal/CASCADE is present. |
| Descriptor graph | `scripts/a3-descriptor-validator.mjs:1-17` | Pins gate hashes, exact eight-unit order, mandatory edges, and cycle detection; remains design-only/disabled. |
| Acceptance fixture | `tests/fixtures/option-b-a3-r2-acceptance.sql:1-31` | Contains bounded synthetic inserts, expected negative cases, SQLSTATE capture and rollback; remains nonexecuted. |

## Offline evidence

Command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
git diff --check
```

Result: **291 passed, 0 failed, 0 skipped, 0 todo**. No database-dependent test was run.

Focused A3/A2 tests also pass, including mandatory-edge removal, dependency-cycle rejection, gate executable assertions and fixture-content checks.

## Changed-file hashes

The current hashes of the changed R3 evidence artifacts are recorded in the archive receipt. The frozen source SHA remains `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`.

## Remaining blockers

1. The polymorphic `financial_events.source_type/source_id` authority matrix is not yet established as a complete source-backed catalog/recognition contract; Unit 04 only enforces paired presence and lineage. This is an offline structural gap, not merely a live-verification item.
2. The candidate SQL has not been parsed or executed by PostgreSQL 17. Catalog semantics, relation names, constraint names and SQL compatibility remain live-unverified.
3. Historical data audits, duplicate resolution, constraint validation and any backfill remain unexecuted and require a separately authorized disposable target.
4. The A3 descriptor and all SQL remain candidate-only. No operational manifest, numbered migration, migration approval or execution authority was changed.

## Decision

R3 is **PARTIAL**, not accepted as complete, because the source-level polymorphic authority matrix and live PostgreSQL verification remain outstanding. The corrected artifacts are suitable for the next independent source review; they are not authorization to execute.
