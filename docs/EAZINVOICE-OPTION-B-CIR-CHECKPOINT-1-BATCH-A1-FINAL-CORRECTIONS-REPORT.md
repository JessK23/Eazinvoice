# Batch A1 Final SQL Corrections

Status: `EAZINVOICE_OPTION_B_GATE_2B_A_CIR_CHECKPOINT_1_PARTIAL`

## Unit 01

Previous behavior: verified ownership columns and primary-key names plus eight relationship type pairs, but did not verify canonical `eazinvoice_companies.id`, `eazinvoice_companies.business_id`, `eazinvoice_businesses.id`, ownership compatibility, or primary-key types.

Corrected behavior: the final catalog-driven `DO` blocks verify canonical identifier presence/types, parent-business compatibility, every resource ownership column against the canonical types, and each primary-key column type while preserving `id` versus `line_id`.

File: `database/design/option-b-corrected-track/implementation/group-a1-01-ownership-preparation-CANDIDATE-NOT-APPROVED.sql`

Previous SHA-256: `E79C8D59CCAA769A4A270093FFE342428120DA6F61530D520C882D4545184980`

New SHA-256: `1EEBB0A5FC5E2B4687B64C9609DCEA8A604FD8B469C023F7297A56B286E366F9`

## Unit 05

Previous behavior: counted selected `pg_class` dependencies referencing only the supporting index and excluded dependency categories broadly.

Corrected behavior: captures exact historical constraint and supporting-index OIDs; enumerates dependency `classid`, `objid`, `objsubid`, `refclassid`, `refobjid`, `refobjsubid` and `deptype`; classifies references to the historical constraint versus index; rejects unexpected identities; and verifies `indnullsnotdistinct = false` for the approved replacement uniqueness semantics. Replacement verification still precedes restrictive `DROP CONSTRAINT` and uses no `CASCADE`.

File: `database/design/option-b-corrected-track/implementation/group-a1-05-uniqueness-reconciliation-CANDIDATE-NOT-APPROVED.sql`

Previous SHA-256: `A2D27EF171A750818BF8740D8C0EF81B9216E0C3300C124B1541676E4548BDF2`

New SHA-256: `9975404804FD66E391F95B7535A8E2C3F4EA1E456B6856302960ACAF62847BF7`

Unit 04 was not modified.

## Evidence and tests

- Non-executable acceptance candidates: `tests/fixtures/batch-a1-postgres-acceptance-candidates.mjs`.
- Object checklist: `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A1-OBJECT-CHECKLIST.md`.
- Application register: `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A1-APPLICATION-COMPATIBILITY-REGISTER.md`.
- Focused command: `node --test tests/option-b-gate-2b-a-batch-a1.test.js tests/option-b-phase-2b7.test.js tests/option-b-gate-2b-a-sql-mutation.test.js` — 46 passed.
- Broader command: `$files=Get-ChildItem tests -File | Where-Object {$_.Name -match '^(option-b-phase-2b[1-7]|option-b-gate-2b-a.*|option-b-gate-2b-a-remediation-r[1-4].*)\\.test\\.js$'} | ForEach-Object FullName; node --test $files` — 203 passed, 0 failed.
- No PostgreSQL connection, SQL execution, migration, audit, role, grant or service operation occurred.
