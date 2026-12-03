# Gate 2B-A Remediation R1.1 — Atomic Membership and Seat Management

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R1_1_CORE_IMPLEMENTED_OFFLINE`

## Implemented candidate mechanisms

Updated the existing isolated candidate units only:

- `company-invitation-reservation-CANDIDATE-NOT-APPROVED.sql`
  - `eazinvoice_create_company_invitation`: locks the company, locks the entitlement, validates active inviter membership and entitlement, counts active non-owner members plus pending reservations, then inserts reservation and invitation atomically.
  - `eazinvoice_accept_company_invitation`: locks invitation, company and reservation; validates pending state, expiry and token hash; inserts membership and consumes the existing reservation in one transaction.
  - `eazinvoice_release_company_invitation`: handles cancellation, revocation and expiry while preserving invitation history and releasing the reservation.
- `company-membership-authority-CANDIDATE-NOT-APPROVED.sql`
  - `eazinvoice_suspend_company_membership`: locks company, suspends active non-owner membership and increments authorization version.
  - `eazinvoice_revoke_company_membership`: locks company, revokes membership and increments authorization version.
  - `eazinvoice_reactivate_company_membership`: locks company and entitlement, rechecks active non-owner capacity, then reactivates suspended membership.

All seat-changing paths use the same company-row serialization lock. The functions are `SECURITY INVOKER`; trusted caller validation, role privileges, RLS and capability integration remain R4 dependencies. No raw token is stored, and no invitation delivery is activated.

## Remaining dependencies

- PostgreSQL execution and concurrency verification remain deferred to Phase 2C.
- Baseline table compatibility remains unresolved.
- Full trusted actor/capability validation and direct-write prevention require R4.
- Historical membership/entitlement transition remains R5.
- No automatic retry or uncertain-commit recovery is introduced.

## Tests and integrity

R1.1-focused tests cover atomic reservation/acceptance, release paths, lifecycle locking, authorization dependency, manifest exclusion and candidate metadata. The full Phase 2B.1–2B.7, Gate 2B-A and R1 suites passed: 63 tests total. Syntax checks and `git diff --check` passed. Candidate hashes were updated in the isolated descriptor.

Protected historical migrations, manifests and operational track definitions were not modified. No PostgreSQL connection, SQL execution, migration, role/grant/RLS change, operational membership activation, startup or production operation occurred.

## Readiness

- Internal R1.1 state-transition implementation: **CORE IMPLEMENTED OFFLINE**.
- Trusted authorization integration: **BLOCKED pending R4**.
- Historical baseline: **BLOCKED**.
- PostgreSQL enforcement/concurrency: **DEFERRED**.
- Final migration packaging: **BLOCKED**.
- R2 accounting integrity: may proceed as a separate bounded offline phase.
- Operational application and Stage 3: **NO-GO**.
