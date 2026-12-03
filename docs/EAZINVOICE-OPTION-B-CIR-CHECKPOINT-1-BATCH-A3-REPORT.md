# EazInvoice CIR Checkpoint 1 — Batch A3 Offline Structural Implementation

## Classification

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_OFFLINE_READY`

Batch A2 remains `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_4_R4_PARTIAL`. Its mandatory closure register blocks integrated acceptance and activation. This report covers only repository-only Batch A3 preparation.

## Source-backed resource inventory

Historical origins are migrations `008_accounting_foundation.sql`, `009_accounting_journals_and_books.sql`, `013_financial_events_accounting_posting.sql`, `020_accounting_periods_balance_sheet_readiness.sql`, `023_transactional_financial_persistence.sql`, `025_accounting_authority_alignment.sql`, and `044_accounting_integrity_reversals_reconciliation.sql`.

| Resource | Classification | Current evidence | A3 treatment |
|---|---|---|---|
| `eazinvoice_ledger_accounts` | company-owned financial resource | migrations 008, 013, 027; application `apps/api/src/postgres-accounting.js` | resource/type/ownership and account identity candidate |
| `eazinvoice_ledger_transactions` | company-owned financial resource | migrations 008, 013; application accounting writer | source identity and company relationship candidate |
| `eazinvoice_ledger_entries` | company-owned child resource | migrations 008, 013; transaction/account joins in accounting source | same-company relationship candidate |
| `eazinvoice_journal_entries` | company-owned authoritative journal representation | migrations 008, 013, 023, 044; journal poster | company relationship and lineage candidate |
| `eazinvoice_journal_lines` | company-owned child resource | migrations 009, 013, 023; accounting source | same-company journal/account candidate |
| `eazinvoice_financial_events` | company-owned financial event identity | migrations 013, 016, 023; `postgres-accounting-event-repository.js` | company idempotency and journal relationship candidate |
| `eazinvoice_financial_divergence_checks` | source-dependent integrity evidence | migration 023; `postgres-state.js` | deliberately not forced to company ownership |

The source shows historical `business_id` ownership and application writers that remain compatibility-sensitive. No historical ownership mapping or backfill was performed.

## Candidate units

Eight candidate-only SQL units were added under `database/design/option-b-corrected-track/implementation/`, with an eight-node disabled descriptor at `database/design/option-b-corrected-track/batch-a3-dependencies-DRAFT.json`:

1. Resource and ownership preparation.
2. Composite unique target inventory.
3. Financial relationship inventory.
4. Fail-closed historical audit gate.
5. Catalog dependency inventory.
6. Constraint-validation prerequisites.
7. Mandatory ownership classification.
8. Ownership immutability contract.

They are read-only candidate artifacts; no `ALTER`, `CREATE`, trigger activation or operational registration is performed. Polymorphic source types remain unresolved pending complete source/runtime reconciliation; arbitrary nonempty source IDs are not accepted as proof of a valid financial relationship.

## Closure-register enforcement

The persistent register is:

`database/design/option-b-corrected-track/batch-a2-mandatory-closure-register.json`

Human-readable companion:

`docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A2-MANDATORY-CLOSURE-REGISTER.md`

Validator: `scripts/a2-closure-register-validator.mjs`.

It rejects missing/duplicate IDs, unsupported closure classes, unsupported closed claims, missing evidence, integrated acceptance, and operational activation while Batch A2 is PARTIAL. Batch A3 validation remains permitted independently.

## Offline verification

Focused command:

```powershell
node --test tests/a2-closure-register.test.js tests/a3-structural.test.js
```

Applicable command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
git diff --check
```

The prior applicable baseline remains 281 passed, zero failed, zero skipped; the historical 285-test discrepancy is retained for independent reconciliation. No PostgreSQL connection or SQL execution was performed.

## Acceptance matrix

| Area | Status |
|---|---|
| A3 artifact declarations and hashes | Offline implemented |
| A3 dependency ordering and disabled execution | Offline implemented |
| A2 closure register persistence/enforcement | Offline implemented; A2 remains open |
| Canonical company ownership | Candidate/design only |
| Historical ownership and financial lineage | Live/historical verification required |
| PostgreSQL compilation and catalog enforcement | Deferred live verification |
| Double-entry balancing and financial recognition authority | CIR financial acceptance required |
| Operational activation | Blocked |

## Frozen architecture

Batch A2 SQL was not modified as part of A3. The frozen combined structural source remains SHA-256 `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`. FIN-01–FIN-27 and the approved accounting policy remain applicable.

## Remaining blockers

Independent acceptance must verify the A2 closure register, PostgreSQL 17 compilation/catalog behavior, historical ownership, exact source relationships, financial recognition responsibility, concurrency controls, and disposable acceptance fixtures. Stage 3 remains NO-GO; Batch A4/A5 are not started.
