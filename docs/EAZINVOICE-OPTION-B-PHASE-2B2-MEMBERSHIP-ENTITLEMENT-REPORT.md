# EazInvoice Option B Phase 2B.2

## Membership, Invitation and Entitlement Foundation

Classification: `EAZINVOICE_OPTION_B_PHASE_2B2_MEMBERSHIP_ENTITLEMENT_OFFLINE_READY`

This is repository-only design preparation. No database, migration, authentication, subscription behavior, invitation delivery, role, grant or service was modified.

## Artifacts

- `database/design/company-membership-entitlement-foundation-DRAFT-NOT-EXECUTABLE.sql`
- `tests/option-b-phase-2b2.test.js`
- `docs/EAZINVOICE-OPTION-B-PHASE-2A-CANONICAL-TRACK-PREPARATION.md`
- `database/design/canonical-company-foundation-DRAFT-NOT-EXECUTABLE.sql`

The new SQL is outside `database/migrations`, absent from the manifest and explicitly not approved for execution.

## Membership contract

Business membership establishes parent-business association. Company membership is separate and requires a valid `(company_id, business_id)` relationship. Parent membership alone does not authorize company accounting access.

Company membership records must retain role, permissions, status, provenance, activation, suspension, revocation and audit timestamps. Email is invitation targeting only; it is not ownership or authorization.

## Entitlements

The draft records a company-specific entitlement projection while leaving billing ownership authoritative in the existing subscription system. Limits are:

| Plan | Additional members per company | Total including owner |
|---|---:|---:|
| Free | 0 | 1 |
| Standard | 0 | 1 |
| Pro | 2 | 3 |
| Business | 4 | 5 |

There is no parent-business seat pool. Billing-scope ambiguity remains an owner decision; no second paid subscription model was invented.

Direct downgrades remain prohibited. Renewal is allowed. Expiry and failed renewal do not automatically downgrade or terminate an account.

## Invitations and reservations

Invitations are scoped to business, company, recipient, inviter, role, permissions, token hash, expiry, status and seat reservation. Unknown recipients do not receive fictitious user identities.

Acceptance must atomically consume the existing reservation and create one membership. Expired, cancelled or revoked invitations release reservations. Duplicate acceptance and token replay must fail.

Suspension releases a seat. Reactivation requires fresh company authorization and capacity validation.

## Concurrency contract

Future implementation must lock or serialize company entitlement state while counting active memberships and valid pending reservations. Invitation creation, acceptance, cancellation, expiry, suspension and reactivation must not use independent count-then-insert operations.

Live PostgreSQL locking and concurrency verification remain deferred.

## Account termination and fresh registration

This phase does not implement termination, email release, deletion or authentication changes. The design requires a fresh `user_id`, `business_id`, company identities, subscription identity, memberships and authorization context after re-registration. Historical accounting, memberships, invitations, reservations and KYC must not transfer automatically.

Retention, archival, financial settlement and expired-account access require separate approval.

## Phase 2B.1 reconciliation

The Phase 2B.1 identity draft remains the authority for company identity. The membership draft references that model and does not redefine business or company ownership.

## Acceptance matrix

| Area | Offline status |
|---|---|
| Composite business/company membership | PASS structurally |
| Sibling-company separation | PASS by contract; live DB deferred |
| Parent membership not sufficient for accounting | DOCUMENTED; application/RLS deferred |
| Per-company Free/Standard/Pro/Business limits | PASS structurally |
| Owner excluded from additional-member count | DOCUMENTED; enforcement deferred |
| Invitation reservation and token hash | PASS structurally |
| Unknown recipient without fake user | DOCUMENTED |
| Expiry/cancellation/revocation | PASS structurally |
| Duplicate acceptance/replay | DOCUMENTED; runtime deferred |
| Suspension/reactivation | DOCUMENTED; runtime deferred |
| Concurrent seat operations | CONTRACT PREPARED; live verification deferred |
| No downgrade policy | PASS documented |
| Fresh registration independence | PASS documented |
| No email-based ownership | PASS structurally |
| Draft outside executable path | PASS |
| Historical migrations/manifest unchanged | PASS by repository inspection |
| No PostgreSQL connection | PASS |

## Deferred Phase 2B.3 dependencies

- Company-scoped capability issuance and revocation.
- Application membership and invitation services.
- Company RLS and FORCE RLS activation.
- Seat enforcement against authoritative subscription state.
- Transactional PostgreSQL concurrency tests.
- KYC and accounting integration.
- Live migration and role verification.

## Preserved lockout

Operational migration execution remains disabled by the existing safety layer. Trust-anchor provisioning, approval issuance, database identity verification and migration execution remain unauthorized.
