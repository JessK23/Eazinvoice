# EazInvoice Batch A3 R4-B — Offline Structural Implementation

## Status

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_PARTIAL`

FIN-28–FIN-32 were owner-approved for candidate-only implementation. No PostgreSQL, SQL, migration, role, grant, historical correction, service or production operation was performed.

## Implemented

- Added owner-approved addendum: `docs/EAZINVOICE-FINANCIAL-POSTING-AUTHORITY-AND-RECOGNITION-ADDENDUM-V1.0.md`.
- Added versioned R4-B contract: `database/design/option-b-corrected-track/batch-a3-r4b-financial-authority-contract.json`.
- Added offline validator and negative tests.
- Corrected the historical event-idempotency contract to preserve migration 013’s unconditional `(business_id,idempotency_key)` unique index.
- Recorded migration 008’s ledger-entry FK identities as unresolved rather than presumed.
- Preserved migration 023’s bigint divergence-check identity and nullable business scope.
- Added both staged event/journal directions without imposing mutually immediate insertion requirements.
- Recorded the journal-based authority, event-first posting target, company-scoped uniqueness, non-destructive persistence and Checkpoint 2 synchronization blocker.
- Preserved existing R3 candidate SQL, acceptance fixture, operational manifests and Batch A2 closure state.

## Source evidence

Historical schema: `database/migrations/008_accounting_foundation.sql:3-91`, `009_accounting_journals_and_books.sql:1-24`, `013_financial_events_accounting_posting.sql:3-44`, `023_transactional_financial_persistence.sql:47-98`.

Application writers/readers: `apps/api/src/accounting-service.js:175-1078`, `apps/api/src/postgres-financial-sync.js:49-54,160-243`, `apps/api/src/financial-reporting-service.js:147-155,1091-1221`.

## Offline results

Commands:

```powershell
node scripts/a3-r4b-contract-validator.mjs
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
git diff --check
```

R4-B validator: PASS. Applicable suite: **299 passed, 0 failed, 0 skipped, 0 todo**. These are offline contract/source tests, not PostgreSQL behavior tests.

## Remaining blockers

1. Existing PostgreSQL synchronization still deletes and reinserts financial tables; operational retirement is deferred to Checkpoint 2.
2. Current reporting and synchronization paths contain business-scoped behavior requiring operational company-scope integration.
3. Historical FK identities and live catalog compatibility remain unverified.
4. Historical ownership transition, duplicate audits, PostgreSQL execution and disposable acceptance remain outstanding.

R4-B therefore remains PARTIAL. Batch A2 remains PARTIAL, integrated acceptance is blocked, migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`, and Stage 3 remains NO-GO.

## Completion update

The subsequent completion pass made actual candidate changes: Unit 03 now includes staged reciprocal event/journal company FKs; Unit 06 validates the reciprocal FK; Unit 05 uses independently defined legacy/replacement relationship contracts and permits absent historical legacy constraints without inventing them; the operational descriptor now places the unique-target gate after Unit 02; and a genuine R4-B fixture is present at `tests/fixtures/option-b-a3-r4b-acceptance.sql`. The policy addendum now prohibits cross-company financial FKs and ledger access without an inter-company exception.

The candidate remains PARTIAL because canonical company-table identity and live compatibility are unresolved, and the existing destructive synchronization/business-scoped application paths remain Checkpoint 2 blockers. These are not deferred source defects; they are explicitly recorded as incomplete operational integration requirements.
