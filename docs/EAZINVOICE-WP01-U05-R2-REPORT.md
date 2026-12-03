# EazInvoice WP01-U05-R2 — Actual Executable Legacy and Dependency Contract Correction

Status: `EAZINVOICE_BATCH_A3_WP01_U05_R2_PARTIAL`

## Implemented corrections

- Added independent `legacy_contract` and `legacy_validated` fields to all six relationship rows.
- Enforced `EXPECTED_PRESENT`, `EXPECTED_ABSENT`, and `UNRESOLVED_SOURCE_CONTRACT` fail-closed branches.
- Derived expected child and parent relation identities from public relation names, independently of the replacement constraint under test.
- Removed the ineffective `IF legacy_oid IS NULL THEN NULL; END IF;` behavior.
- Added executable outgoing dependency cardinality and tuple checks, including dependent sub-ID checks.
- Added executable incoming internal-trigger dependency cardinality, type, and tuple checks.
- Updated the separate source verifier and all 23 Unit05 mutations to test executable predicates and individual expected errors.

## Verification

Command: `node --test tests/a3-unit05-source.test.js`

Result: 23 passed, 0 failed, 0 skipped.

Syntax: `node --check scripts/a3-unit05-source-verifier.mjs` — passed.

Frozen Unit06 SQL, verifier, and tests were not modified. No PostgreSQL connection, SQL execution, migration, role, grant, service, or application operation occurred.

## Exact source hash

`database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql`

SHA-256: `69C5165D5E1456DA66075B56F628DFF46263AFE15F7EA81B97EF2E193C0373E3`

Previous U05-R1 SHA-256: `3204477875E6545998FAB261B696004D0D6CD4912ACEAAF32BBDC67C62068418`.

## Remaining blockers

The candidate remains non-approved and live-unverified. The exact PostgreSQL 17.11 equality-operator dependency set and complete trigger-role allowlist require independent catalog/source verification before this candidate can be classified offline-ready for operational use. The historical source matrix is represented in the SQL contract but has not been independently accepted as a complete authoritative six-row artifact in this task. Full applicable regression and archive reproduction remain to be completed below.
