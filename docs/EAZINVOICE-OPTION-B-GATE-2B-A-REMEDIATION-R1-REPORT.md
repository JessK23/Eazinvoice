# Gate 2B-A Remediation R1 — Canonical Schema, Membership and Entitlements

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R1_PARTIAL`

## Implementation performed

Added five descriptive, implementation-grade candidate SQL units under `database/design/option-b-corrected-track/implementation/`:

- `canonical-company-schema-CANDIDATE-NOT-APPROVED.sql`
- `canonical-membership-schema-CANDIDATE-NOT-APPROVED.sql`
- `company-entitlement-schema-CANDIDATE-NOT-APPROVED.sql`
- `company-invitation-reservation-CANDIDATE-NOT-APPROVED.sql`
- `company-membership-authority-CANDIDATE-NOT-APPROVED.sql`

They define concrete tables, keys, parent/company foreign keys, checks, indexes, identity/lifecycle triggers, seat-lock helper, invitation token hashing, entitlement limits and no-downgrade validation. The candidate descriptor was extended with exact SHA-256 hashes and dependency/gate metadata.

No candidate is executable, numbered, registered in the operational manifest, or approved. Historical migrations, manifests, roles, grants and databases were not modified.

## Scope status

- Canonical company schema: **PARTIALLY_IMPLEMENTED_OFFLINE**. It depends on verified baseline `eazinvoice_businesses`/`eazinvoice_users` definitions and future transition validation.
- Business/company membership: **PARTIALLY_IMPLEMENTED_OFFLINE**. Lifecycle and ownership constraints exist; trusted actor authority and concurrency acceptance remain deferred.
- Entitlement projection: **PARTIALLY_IMPLEMENTED_OFFLINE**. Limits are concrete; authoritative billing integration is unresolved.
- Invitation/reservation: **PARTIALLY_IMPLEMENTED_OFFLINE**. Schema and company-row lock helper exist; atomic mutator procedures and R4 privileges remain incomplete.
- Membership authority: **BLOCKED_BY_DEPENDENCY** for operational use until R4 role/capability authority exists.

## Remaining defects

1. **Critical:** Candidate SQL references baseline tables whose exact live definitions are unverified.
2. **Critical:** The seat-lock helper alone does not implement complete invitation acceptance, expiration, cancellation, suspension, reactivation and capacity mutation transactions.
3. **High:** No complete trusted actor/owner authorization function is exposed; R4 capability and role boundaries are required.
4. **High:** Candidate descriptor now contains historical design units and implementation units; a future packaging review must select one authoritative implementation per entity to avoid duplicate schema definitions.
5. **High:** Historical ownership mapping and migration 027/032/039/042 compatibility remain unresolved.

## Tests

The R1-focused tests cover concrete object presence, composite ownership, lifecycle guards, entitlement limits, candidate hashes and operational-manifest exclusion. The full Phase 2B.1–2B.7 and Gate 2B-A suites remain required. Offline tests do not prove PostgreSQL syntax, concurrency, role privileges or RLS enforcement.

## Protected boundaries

The Phase 1C-R2 migration lockout remains fail-closed. No PostgreSQL connection, SQL execution, migration, role/grant/RLS change, financial operation, application startup or provider operation occurred. Stage 3 remains NO-GO.

## Next bounded phase

R2 should implement and test the accounting-integrity candidate units only after resolving the baseline table contract and selecting one authoritative canonical schema unit. It must not register or execute the candidate track.
