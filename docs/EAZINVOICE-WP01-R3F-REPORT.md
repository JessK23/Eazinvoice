# EazInvoice WP01-R3F — Dedicated Unit06 Exact Relationship Contract

Status: `EAZINVOICE_BATCH_A3_WP01_R3F_UNIT06_PARTIAL`

## Scope

This change is limited to the candidate Unit06 source contract and its offline validator/tests. Existing migrations, manifests, Unit05, closure classifications and operational migration lockout were preserved. No PostgreSQL connection, SQL execution, migration execution or service operation occurred.

## Implementation

- `database/design/option-b-corrected-track/implementation/group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql`: adds an independent 20-row relationship contract, ordered child/parent attribute checks, type-array checks, target-index checks, match/update/delete checks, deferrability checks, named constraint validation, and three trigger catalog contracts.
- `scripts/a3-unit05-source-validator.mjs`: adds `validateUnit06Source` and rejects missing transaction boundaries, contract fields, catalog assertions, validation statements and trigger checks.
- `tests/a3-r2c3-catalog-closure.test.js`: adds Unit06 baseline and mutation tests while retaining the existing Unit05 tests.
- `database/design/option-b-corrected-track/batch-a3-dependencies-DRAFT.json`: records the current Unit06 candidate hash.

## Offline evidence

Focused Unit05/Unit06 test command: `node --test tests/a3-r2c3-catalog-closure.test.js` — 6 passed, 0 failed.

Applicable offline suite command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
```

Result: 323 tests, 323 passed, 0 failed. `git diff --check` completed without whitespace errors; Git emitted only existing LF/CRLF normalization warnings.

## Residual defects and limits

The SQL does not yet constitute a complete exact trigger contract: timing/event bits and all required trigger semantics are not independently asserted at the required level. Historical-integrity and dependency prerequisites are not implemented as executable catalog gates. Actual deployed constraint OIDs, trigger definitions, dependency graphs, applied-ledger state and historical data remain unverified by design.

Accordingly this is PARTIAL, not READY. The next bounded work is to close the exact trigger contract and executable historical/dependency gates, followed by independent offline review. WP02 and live database work remain unauthorized.
