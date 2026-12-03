# A2-R3.2R Deliverable 2 R2 — Catalog Enforcement and Dependency Sequencing

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

The accepted payment-provenance definitions were preserved. This was repository-
only candidate work; no PostgreSQL or SQL execution occurred.

## Catalog corrections

Candidate verifier:
`database/design/option-b-corrected-track/implementation/group-a2-r3-2r-catalog-verification-CANDIDATE-NOT-APPROVED.sql`

Current SHA-256: `FBAB1CB8AF8168E226E045764457604E64EBA52DDA73A5C42FCBDB59E0CEF0C9`.

The verifier now evaluates, rather than merely retrieves, NULL uniqueness and
immediate uniqueness; normalizes ordered attributes; checks btree access method,
operator-class/collation cardinality, validity/readiness, predicates and
expressions; and compares the provider predicate to the exact intended expression.
Duplicate detection is definition-based across the applicable A2 targets.

These are static PostgreSQL 17 candidate checks. Catalog compilation and runtime
behavior remain unverified.

## Dependency corrections

Both descriptors now explicitly require Unit02 before the structural prerequisites
and catalog verification, declare catalog compilation/provider namespace as external
gates, and retain historical mapping, writer compatibility and activation gates.
No frozen A1 or A2 Units01–08 were modified.

## Regression evidence

Applicable command:
`$files=Get-ChildItem tests -File | Where-Object {$_.Name -match '^(option-b-phase-2b[1-7]|option-b-gate-2b-a.*|option-b-gate-2b-a-remediation-r[1-4].*)\\.test\\.js$'} | ForEach-Object FullName; node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-catalog.test.js $files`

Result: 245 passed, 0 failed, 0 skipped, 0 todo. Syntax checks and `git diff
--check` passed.

Deliverable 3 behavioral fixture completion remains explicitly outstanding. Stage 3
remains NO-GO.
