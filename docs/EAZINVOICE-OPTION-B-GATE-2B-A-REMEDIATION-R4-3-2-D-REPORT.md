# R4.3.2-D — Canonical ownership compatibility and RLS dependency closure

## Classification

`EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R4_3_2_D_PARTIAL`

The repository-only structural gap is addressed with a candidate ownership inventory, guarded structural preparation, a read-only historical audit candidate, a complete ownership/RLS disposition matrix, and a source-review package. It is not safe to claim CORE_IMPLEMENTED_OFFLINE because exact baseline column compatibility, SQL compilation, historical mappings, policy replacement, and effective privileges remain unverified.

## Implemented files

- `database/design/option-b-corrected-track/implementation/canonical-ownership-compatibility-CANDIDATE-NOT-APPROVED.sql`
- `database/design/option-b-corrected-track/implementation/historical-company-ownership-audit-CANDIDATE-NOT-APPROVED.sql`
- `docs/EAZINVOICE-OPTION-B-CANONICAL-OWNERSHIP-COMPATIBILITY-MATRIX.md`
- `docs/EAZINVOICE-OPTION-B-GATE-2B-A-REMEDIATION-R4-3-2-D-SOURCE-REVIEW-PACKAGE.md`
- `tests/option-b-gate-2b-a-remediation-r4-3-2-d.test.js`

## Findings

The historical migrations create user, parent-business, financial, security and KYC objects with uneven ownership columns. Existing R2 units cover only a subset of financial columns and constraints. R4.3.2 policy candidates therefore could not safely cover every table. The new candidate records every source-confirmed resource and keeps activation locked for tables requiring mapping or live compatibility verification.

The candidate does not infer ownership, backfill rows, validate constraints, enable operational RLS, replace legacy policies, or alter the approved manifest. It preserves independent `business_id` and `company_id` identities and treats inter-company transactions as a separate reviewed workflow.

## Acceptance coverage

Offline structural tests cover ownership disposition, independent identities, read-only audit shape, candidate-only placement, and review-package boundaries. The prior R4.3.2 suite remains required. Live PostgreSQL compilation, historical data audit, constraint validation, RLS/FORCE RLS behavior, role privileges and pooled-session behavior are deferred.

## Dependency closure

The existing descriptor remains design-only. The new unit must depend on `canonical-company-schema-candidate` and precede financial constraints, company-scoped RLS and policy replacement. It must not be registered as an executable migration or assigned a migration number.

## Remaining blockers

1. Read-only catalog/data audit on a separately approved disposable target.
2. Explicit mapping for every non-nullable historical company owner; no default-company inference.
3. PostgreSQL compilation and constraint compatibility review.
4. Legacy policy inventory and controlled replacement design.
5. Role/grant, FORCE RLS and transaction-context verification.

R4.3.3 is not ready for activation. R5 historical transition, R2 financial defects, and Stage 3 remain separately gated and NO-GO.
