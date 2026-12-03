# EazInvoice WP01-R3G — Precise Unit06 Source Corrections

Status: `EAZINVOICE_BATCH_A3_WP01_R3G_UNIT06_PARTIAL`

The assigned repository-only corrections are substantially implemented and covered by offline tests. The candidate remains PARTIAL because the post-validation block verifies individual validation states but does not literally re-execute the complete 20-row pre-validation contract a second time, and generated PostgreSQL trigger identities remain live-only. WP01 remains PARTIAL overall; WP02 and Stage 3 remain NO-GO.

## Corrections

- Replaced the invalid `pg_class.indexrelid` lookup with `pg_index.indexrelid`, joined to `pg_class.oid`, and checked `indrelid` against the independently resolved expected parent OID.
- Preserved the 20-row contract and added independent expected parent relation, ordered columns, expected types, exact target index, referential actions, deferrability, initial deferral, and pre-validation checks.
- Added an explicit execution blocker for trusted historical-audit and Unit05 dependency-reconciliation evidence; no caller-controlled `application_name` prerequisite remains.
- Added exact trigger checks for public owner schema/relation, function identity/signature/return type, `tgtype=21`, enabled state, non-internal state, constraint association, deferrability, initial deferral and `tgattr` restrictions.
- Added individually named post-validation acceptance for all 20 constraints; aggregate `LIKE`/count acceptance was removed.
- Corrected FP-01–FP-20 audit meanings to the approved financial process-stage definitions and retained historical/candidate/target distinctions.

## Tests

Focused command: `node --test tests/a3-r2c3-catalog-closure.test.js` — 6 passed, 0 failed.

Applicable suite: `node --test $files` where `$files` selects `option-b-phase-2b*`, `option-b-gate-2b-a*`, `a2-*`, and `a3-*` test files — 323 passed, 0 failed.

`git diff --check` completed with no whitespace errors; only existing line-ending normalization warnings were emitted.

The mutation suite covers invalid catalog column, missing parent assertion, expected-type removal, target-index removal, duplicate relationship, missing validation, count-only post-validation, caller-controlled prerequisite, trigger identity/type/internal/constraint/deferrability/attribute restrictions, premature transaction boundary and missing validation operation.

## Remaining live-only requirements

Actual OIDs, deployed constraint states, generated PostgreSQL trigger identities, trigger catalog values, historical audit results, Unit05 dependency evidence, applied ledger state, and PostgreSQL 17 behavior require a separately authorized disposable/live verification. No such operation was attempted.
