# EazInvoice WP01-R3C — Unit 05/06 Residual Enforcement

Status: `EAZINVOICE_BATCH_A3_CONTROLLED_CLOSURE_WP01_R3C_PARTIAL`

## Implemented

Unit 05 now enforces, inside its read-only `DO` block:

- exact FK `conindid` equality with the named target index;
- ordered child and parent attribute identities;
- validation-stage state;
- exact target relation and ordered target keys;
- index uniqueness, validity, readiness, immediacy, btree method, predicate/expression nullness, null semantics and index-option constraints;
- operator-class and collation inspection;
- structured dependency identity checks.

Source: `database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql:5-58`.

Unit 06 now uses one explicit transaction boundary, enforcing prerequisite checks, all 20 individual `VALIDATE CONSTRAINT` statements, and post-validation assertions before `COMMIT`.

Source: `database/design/option-b-corrected-track/implementation/group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql:1-31`.

The closure validator now uses its module location as the repository root, rejects embedded backslashes, streams bounded evidence reads, and rejects completion classifications without an independently implemented verifier.

Source: `scripts/a3-closure-register-validator.mjs:1-75`.

The existing source validator was strengthened so required enforcement expressions—not token presence in evidence queries—are required.

Source: `scripts/a3-unit05-source-validator.mjs:1-26`.

## Verification

Focused command:

```powershell
node --test tests/a3-r2c3-catalog-closure.test.js
```

Result: 5 passed, 0 failed.

Applicable regression command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
```

Result: 322 passed, 0 failed. `git diff --check` produced no whitespace errors; existing line-ending warnings only.

## Hashes

- Unit 05: `AF1994A03110483782283042F2AA3914E455E922ABFFC049AD85EF920E4CE6A5`
- Unit 06: `AD85944887812964E2C8C395487D9DE58B45B56C8097553CEEA1BE37B70F8FA8`
- Closure validator: `EBF98C27C37FF6D56C6AC2755755031D6E20E20A132DCCFB9BFB89D700EEE357`
- Unit 05 source validator: `A22E0FA4585E5926BA82DD0BA4B7B152A903814558CE42F8FDE7CE9689DAC36E`
- Updated Unit 05/06 descriptor: hashes recorded in `database/design/option-b-corrected-track/batch-a3-dependencies-DRAFT.json`.

## Outstanding offline blockers

The authoritative architecture inventory currently contains 8 source records, not the requested 44 individual records, and remains marked `partial` in `docs/EAZINVOICE-AUTHORITATIVE-ARCHITECTURE-SOURCE-INVENTORY.json`. Therefore the requested complete 44-entry verification and current FP-01–FP-20 pre/post audit are not demonstrable from repository evidence and were not fabricated.

The dependency checks are source-level candidate assertions only. Actual PostgreSQL dependency tuples, OIDs, catalog semantics, historical data compatibility and trigger catalog state remain live-verification requirements. Unit 06 remains candidate-only and is not executed.

No PostgreSQL connection, SQL execution, migration, role/grant/RLS change, service operation, historical audit, or production operation occurred. WP02 and integrated R2-C5 remain on hold.
