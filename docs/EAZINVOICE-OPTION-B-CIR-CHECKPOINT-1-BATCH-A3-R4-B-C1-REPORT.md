# Batch A3 R4-B Completion C1

## Status

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C1_PARTIAL`

Implemented offline-only canonical ownership and dependency-foundation corrections. No PostgreSQL, SQL, migration, role, grant, service or production operation occurred.

## Completed source changes

- Added historical preflight gate: `group-a3-gate-historical-resource-preflight...sql`.
- Unit 01 now adds candidate company foreign keys for six company-owned resources and retains the financial-event company column preparation.
- Unit 06 now validates those six ownership FKs and the existing reciprocal candidate FK.
- Corrected the descriptor so Unit 01 depends on historical preflight, Unit 02 depends on post-preparation resource catalog and pre-uniqueness, and Unit 03 depends on the unique-target catalog.
- Strengthened the descriptor validator’s mandatory gate identities and prerequisite edges.
- Added a schema-faithful C1 fixture using `legal_name`, `created_by_user_id`, `registration_category`, prerequisite user/business rows and independent account-code expectations.

## Source evidence

Canonical company candidate: `database/design/option-b-corrected-track/implementation/canonical-company-schema-CANDIDATE-NOT-APPROVED.sql:3-19`.

Historical provisioning and legacy behavior: `database/migrations/026_company_provisioning.sql:1-25`, `database/migrations/027_company_bootstrap_authority.sql:1-165`.

Resource preparation: `.../group-a3-01-resource-ownership-preparation-CANDIDATE-NOT-APPROVED.sql:1-17`.

Ownership validation: `.../group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql:1-21`.

Dependency validation: `scripts/a3-descriptor-validator.mjs:5-17`.

## Tests

The full applicable offline suite remains the required gate. The C1 fixture is nonexecuted and does not claim PostgreSQL behavior.

## Explicit C2 register

- Exact reciprocal event/journal lineage and posted-event completeness.
- Polymorphic source recognition and supported-source existence checks.
- Complete Unit 05 catalog comparison against expected legacy/replacement attributes and parent targets.
- Complete incoming/outgoing dependency identity verification.
- Final event-first acceptance fixture and false-positive elimination.

Batch A3, Batch A2 and Stage 3 remain PARTIAL/NO-GO respectively.
