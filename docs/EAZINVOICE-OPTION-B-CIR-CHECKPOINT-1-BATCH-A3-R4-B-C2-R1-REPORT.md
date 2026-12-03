# EazInvoice Batch A3 R4-B C2-R1 — Controlled Sequential Offline Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R1_PARTIAL`

## Completed in this pass

- Replaced the combined C1 closure item with individually identifiable C1-R01 through C1-R10 entries and retained C2-01 through C2-05.
- Strengthened the canonical-company gate to require a single-column primary key whose ordered attribute is exactly `id`, whose type is `text`, and whose parent-pair unique constraint is exactly `(id,business_id)`.
- Strengthened unique-target checks for relation identity, immediate uniqueness, btree access, non-partial/non-expression definitions, operator-class/collation cardinality, ordering options and `NULLS NOT DISTINCT` rejection.
- Made the Unit04 historical audit repeatable-read and bounded with a five-second local statement timeout.
- Preserved six-resource ownership and canonical parent checks and the non-operational migration lockout.

## Requirement matrix

| ID | Source evidence | Offline status | Blocking reason |
|---|---|---|---|
| C1-R01 | canonical-company-catalog gate | Partial | Exact backing-index compatibility still needs full catalog contract. |
| C1-R02 | Unit01 composite FKs | Partial | `MATCH SIMPLE`/nullable parent semantics require source-backed resolution. |
| C1-R03 | unique-target gate | Partial | Full opclass/collation semantic equality is not established. |
| C1-R04 | descriptor validator | Partial | Mandatory supplemental inventory and mutation coverage remain incomplete. |
| C1-R05 | Unit04 audit | Implemented offline | Historical PostgreSQL evidence remains unverified. |
| C1-R06 | Unit04 audit | Partial | Platform/business/company divergence authority is unresolved. |
| C1-R07 | resource-column gate | Partial | Stage-specific catalog and migration-023 identity checks remain incomplete. |
| C1-R08 | pre-uniqueness gate and Unit02 | Partial | Historical unconditional empty-key semantics remain unresolved. |
| C1-R09 | C1 fixture | Partial | Complete financial negative fixture is not present. |
| C1-R10 | structural tests | Partial | Full mandatory mutation matrix is incomplete. |
| C2-01 | Unit02/Unit03/Unit04 | Partial | Supporting partial index and audit do not provide exact reciprocal enforcement. |
| C2-02 | Unit03 and application writers | Open | Posted automatic-event authority/status semantics are not source-established. |
| C2-03 | Unit04 and financial writers | Open | Supported polymorphic source inventory and lineage authority are incomplete. |
| C2-04 | Unit05 | Partial | Independent catalog attribute/OID/dependency reconciliation is incomplete. |
| C2-05 | fixtures | Partial | Full event-first and isolated negative corpus is incomplete. |

## Tests

Full applicable offline command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
git diff --check
```

Result: 303 passed, 0 failed, 0 skipped, 0 TODO. No PostgreSQL connection or SQL execution occurred. `git diff --check` reported only existing line-ending warnings.

## Package and safety boundary

The companion archive includes the A3 descriptor, all eight A3 units, supplemental gates, canonical company candidate, A2 closure register, C1/C2 closure register, A2/A3 validators, applicable tests and fixtures, relevant migration/source evidence, financial policy artifacts and application financial source references. Credentials, secrets, private keys, environment secrets, database dumps and personal records are excluded.

This is not an independent acceptance decision. Batch A1 remains retained, Batch A2 remains PARTIAL, migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`, and Stage 3 remains NO-GO.
