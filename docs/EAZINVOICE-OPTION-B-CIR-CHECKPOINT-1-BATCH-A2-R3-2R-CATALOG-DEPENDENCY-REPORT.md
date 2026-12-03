# A2-R3.2R Deliverable 2 — Catalog Verification and Dependency Ordering

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

Payment provenance remains frozen at offline structural acceptance. This package
contains repository-only candidate verification; no PostgreSQL or SQL execution
occurred.

## Catalog candidate

`database/design/option-b-corrected-track/implementation/group-a2-r3-2r-catalog-verification-CANDIDATE-NOT-APPROVED.sql`

SHA-256: `8936919AF47377AFEEFF41EC7ED9E41FC25ED0606D94C43B5E5EEA76573D24CF`.

The candidate normalizes `pg_index.indkey` through ordered `unnest(...)
WITH ORDINALITY`, resolves attribute names as `text`, checks exact key and total
attribute counts, uniqueness, validity, readiness, predicates, expressions and
provider partial-target semantics. It also detects equivalent duplicate reservation
targets by normalized catalog definition rather than index names.

This is static candidate SQL; PostgreSQL 17 compilation and live catalog evidence
remain unverified.

## Dependency correction

Both descriptors now:

- Explicitly depend on Unit02 before structural prerequisites.
- Register catalog compilation and provider namespace as external gates.
- Retain historical mapping, writer compatibility and Checkpoint 2 gates.
- Remove the stale vendor-payment-persistence-target deferral.
- Preserve design-only execution lockout.

The structural preparation and catalog verification are separate candidate units;
no frozen Batch A1 or Batch A2 Units01–08 were modified.

## Registered Deliverable 3 blockers

The current behavioral SQL remains incomplete for full acceptance: business_id
fixture population, complete parent fixtures, valid vendor reversal/refund cases,
cross-company cases, optional source-payment cases and vendor-identity mismatch
cases remain required. They are recorded as future integrated acceptance gates and
were not expanded in this deliverable.

## Verification

Command:
`$files=Get-ChildItem tests -File | Where-Object {$_.Name -match '^(option-b-phase-2b[1-7]|option-b-gate-2b-a.*|option-b-gate-2b-a-remediation-r[1-4].*)\\.test\\.js$'} | ForEach-Object FullName; node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-catalog.test.js $files`

Result: 241 passed, 0 failed, 0 skipped, 0 todo. Syntax checks and `git diff
--check` passed. No PostgreSQL behavioral test was executed.

Stage 3 remains NO-GO; R3.3, R3.4 and Batch A3 remain on hold.
