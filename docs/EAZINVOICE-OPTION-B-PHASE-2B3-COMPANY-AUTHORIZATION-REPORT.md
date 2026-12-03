# EazInvoice Option B Phase 2B.3

## Company-Scoped Authorization and Capability Foundation

Classification: `EAZINVOICE_OPTION_B_PHASE_2B3_COMPANY_AUTHORIZATION_OFFLINE_READY`

This phase is repository-only. The supporting module is isolated and is not imported by application startup. No capability issuance, RLS activation, database access, role change or grant was performed.

## Artifacts

- `apps/api/src/company-authorization-contract.js`
- `database/design/company-authorization-capability-DRAFT-NOT-EXECUTABLE.sql`
- `tests/option-b-phase-2b3.test.js`
- `docs/EAZINVOICE-OPTION-B-PHASE-2B3-COMPANY-AUTHORIZATION-REPORT.md`

The SQL draft is outside executable migration discovery and absent from the existing manifest.

## Contract

Company authorization requires authenticated `user_id`, parent `business_id`, explicit `company_id`, eligible company lifecycle, active company membership or validated parent-owner authority, requested operation and company permissions.

Capabilities bind user, business, company, operation, audience, purpose, issuance and expiry, nonce and authorization version. A verifier callback represents future approved cryptographic proof; no operational issuer exists in this phase.

Raw `app.business_id` or `app.company_id` values are not authorization proof. The future PostgreSQL contract must independently validate capability authenticity and membership state.

## Acceptance evidence

| Requirement | Evidence |
|---|---|
| Explicit company selection and parent/company relationship | Offline behavioral tests |
| Company A/B identity mismatch rejection | Offline behavioral test |
| Capability identity and operation binding | Offline behavioral test |
| Replay nonce contract | Offline behavioral test |
| Transaction context binding | Offline behavioral test |
| PostgreSQL environment isolation | Offline structural test |
| Draft SQL isolation | Structural validation |
| RLS/FORCE RLS enforcement | Deferred PostgreSQL verification |
| Cryptographic capability proof | Deferred approved integration |
| Pool reuse, cancellation and concurrency | Deferred application/PostgreSQL verification |
| Membership lifecycle invalidation | Documented contract; runtime deferred |
| Inter-company payment authorization | Deferred later phase |

## Deferred requirements and owner decisions

- Company-scoped capability issuance and cryptographic verification.
- Parent-owner delegation semantics.
- Revocation during an in-flight transaction.
- Application route/repository integration.
- PostgreSQL RLS/FORCE RLS activation.
- Live membership, entitlement and pool verification.
- Inter-company payment workflow.
- Role/grant and migration execution approval.

Operational migration execution remains disabled by the existing safety lockout. Stage 3 remains NO-GO.
