# EazInvoice Batch A2 R3.4 R2 — Offline Closure Report

## Decision

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_4_R2_PARTIAL`

Repository-only changes and offline tests completed. No PostgreSQL connection, SQL execution, migration, historical mapping, role/grant change, service startup, or production access occurred.

## Controlling closure matrix

| ID | Source defect | Corrected source | Offline evidence | Classification |
|---|---|---|---|---|
| R2-B-01 | Stage B disabled mandatory key nullability and conflated defaults with generated expressions | `database/design/option-b-corrected-track/implementation/group-a2-r3-2r-stage-b-resource-column-catalog-CANDIDATE-NOT-APPROVED.sql` | R3.4 test plus existing Stage B tests | OFFLINE IMPLEMENTED; live catalog required |
| R2-B-02 | Generated-expression normalization could alter literals | same Stage B file | Generated/ordinary distinction and literal-preserving branch | OFFLINE IMPLEMENTED; live SQL compilation required |
| R2-D-01 | Stage D lacked ordered options and complete target inventory | `.../group-a2-r3-2r-catalog-verification-CANDIDATE-NOT-APPROVED.sql` | Existing catalog tests and R3.4 test | OFFLINE IMPLEMENTED; live catalog required |
| R2-D-02 | Equivalent-index detection was name-filtered/unsafe | same Stage D file | Relation-wide index query and duplicate rejection | OFFLINE IMPLEMENTED; live catalog required |
| R2-G-01 | Pre-uniqueness only reported counts | `.../group-a2-r3-3-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql` | Exception-based 13-check gate and R3.4 tests | OFFLINE IMPLEMENTED; live execution required |
| R2-R-01 | Reconciliation did not enforce exact replacement evidence | `.../group-a2-r3-3-restrictive-reconciliation-CANDIDATE-NOT-APPROVED.sql` | OID separation, relation-wide inventory, PK exclusion | PARTIAL — exact live dependency/replacement evidence required |
| R2-F-01 | Positive fixture silently ignored conflicts | `tests/fixtures/option-b-r3-2r-deliverable-3-behavioral.sql` | Clean-identifier preflight; no `ON CONFLICT DO NOTHING` | OFFLINE IMPLEMENTED; disposable execution required |
| R2-F-02 | Candidate reversal fixtures omitted business ownership | same fixture | Positive fixture now supplies `business_id` | OFFLINE IMPLEMENTED; schema compatibility required |
| R2-V-01 | Archive omitted validator/descriptors and migrations | R2 archive packaging | Final archive inventory receipt | OFFLINE IMPLEMENTED |

## Preserved components

The frozen combined structural source remains unchanged at SHA-256 `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`. Numbered migrations, operational manifests, FIN-01–FIN-27, financial mutators, and accepted A1/A2 structural definitions were not redesigned.

## Tests

Focused command:

```text
node --test tests/option-b-gate-2b-a-batch-a2-r3-4.test.js
```

Result: 5 passed, 0 failed, 0 skipped, 0 todo.

Applicable suite:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*'} | ForEach-Object FullName
node --test $files
```

Result: 279 passed, 0 failed, 0 skipped, 0 todo. `node --check tests/option-b-gate-2b-a-batch-a2-r3-4.test.js` passed. `git diff --check` reported no whitespace errors; only existing LF/CRLF normalization warnings were emitted.

## Remaining gates

The source package is not an operational approval. PostgreSQL 17 compilation, live catalog deparsing, historical data audits, constraint validation, behavioral fixture execution, replacement/dependency evidence, writer compatibility, and activation remain separately authorized gates. The R2 package therefore requests independent offline structural acceptance but remains NO-GO for Stage 3 and Batch A3.
