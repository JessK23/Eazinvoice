# EazInvoice CIR Checkpoint 1 — Batch A3 R2

## Classification

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R2_PARTIAL`

Targeted R2 corrections are implemented offline. The result remains PARTIAL because exact source authority for polymorphic financial records, historical ownership, PostgreSQL compilation and catalog execution remain unresolved; these are not claimed as completed.

## Corrections

| Contract | Actual implementation | Evidence | Status |
|---|---|---|---|
| A resource/ownership | Unit01 adds candidate `company_id` preparation for financial events and verifies ordered PK identity; divergence-check `id` is `bigint`. | `group-a3-01-resource-ownership-preparation-CANDIDATE-NOT-APPROVED.sql` | Offline implemented |
| B unique/FK targets | Unit02 now defines company/id targets for transactions, accounts, journals and events, plus predicate-preserving identities. Unit03 references those composite targets. | Units 02–03 | Offline implemented; catalog availability pending |
| C supplemental gates | Resource catalog, pre-uniqueness and unique-target catalog gates are actual candidate SQL artifacts, not names only. | `group-a3-gate-*-CANDIDATE-NOT-APPROVED.sql` | Offline implemented |
| D audits | Unit04 now rejects missing ownership regardless of business ID, missing parents, cross-company lineage and incomplete polymorphic source pairs. | Unit04 `DO $$` block | Offline implemented; source authority incomplete |
| E reconciliation | Unit05 separates legacy constraint/backing/replacement identities and rejects unexpected dependency types without removal. | Unit05 `DO $$` block | Offline implemented; exact historical identity pending |
| F source authority | Writers and migrations were traced; a nonexecuted acceptance fixture and responsibility notes are included. | report and fixture | Partial: unresolved source authority |
| G descriptor | Supplemental gates are represented as actual hashed artifacts; validator checks gate artifacts, core identities, hashes and dependencies. | A3 descriptor/validator | Offline implemented |
| H closure register | Validator now pins material definition hashes, not only IDs. | `a2-closure-register-validator.mjs` | Offline implemented |
| I regression/fixtures | Added drift and gate tests plus nonexecuted PostgreSQL fixture. | tests and fixture | Offline implemented; runtime pending |

## FK-to-unique-target matrix

| Child | Child key | Parent | Parent target | Stage |
|---|---|---|---|---|
| ledger entries | `(company_id, transaction_id)` | ledger transactions | `(company_id,id)` | Unit02 before Unit03 |
| ledger entries | `(company_id, account_id)` | ledger accounts | `(company_id,id)` | Unit02 before Unit03 |
| journal lines | `(company_id, journal_id)` | journal entries | `(company_id,id)` | Unit02 before Unit03 |
| journal lines | `(company_id, account_id)` | ledger accounts | `(company_id,id)` | Unit02 before Unit03 |
| journal entries | `(company_id, financial_event_id)` | financial events | `(company_id,id)` | Unit02 before Unit03 |

All are mandatory where the child key is non-null in the historical schema. Optional source/lineage references remain nullable and are audited separately. No partial unique index is used as an FK target.

## Source and responsibility findings

Historical evidence: migrations 008/009 define ledger and journal resources; 013 adds business-scoped financial events and lineage columns; 023 adds financial divergence checks and journal-event uniqueness; 044 adds reversal/reconciliation indexes. Relevant writers are `apps/api/src/postgres-accounting.js`, `postgres-accounting-event-repository.js`, `postgres-accounting-journal-poster.js`, `postgres-accounting-integrity.js`, `postgres-financial-sync.js` and `postgres-state.js`.

The source confirms financial events, journals and ledgers participate in one accounting pipeline, but it does not yet establish a complete authoritative polymorphic source registry for every `source_type`. That is an offline blocker. No second recognition authority or mutator redesign was introduced.

## Tests

Focused command:

```powershell
node --test tests/a2-closure-register.test.js tests/a3-structural.test.js tests/option-b-gate-2b-a-remediation-r1.test.js
```

Result: **13 passed, 0 failed, 0 skipped**.

Applicable command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
git diff --check
```

Result: **288 passed, 0 failed, 0 skipped, 0 todo**. The increase from 287 is the material closure-definition regression test. The historical 285-test discrepancy remains documented.

## Preserved boundaries

Batch A2 remains `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_4_R4_PARTIAL`. Frozen combined financial source remains `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`. No Batch A2 financial SQL, operational manifest, numbered migration, role, grant, RLS policy, service or production state was changed.

Stage 3 and Batch A4 remain NO-GO.
