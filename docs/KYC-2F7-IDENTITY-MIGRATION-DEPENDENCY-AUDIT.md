# KYC-2F.7 — Identity Migration Dependency Audit

Status: PARTIAL — MIGRATION PLAN VERIFIED, RUNTIME DEPENDENCIES REMAIN

## Authoritative dependency chain

The minimum repository-owned identity chain is not limited to migrations 003, 005, 011 and 012. It requires the foundation ledger and the canonical business changes:

`001_postgres_foundation.sql → 003_core_business_tables.sql → 004_preserve_duplicate_user_emails.sql → 005_business_workspace_tables.sql → 006_business_audit_events.sql + 006_compliance_engine_foundation.sql → 011_identity_membership_tenant_hardening.sql → 012_canonical_business_identity.sql`

Migration 002 is required only for state-document functionality and is not required by `postgres-identity-repository.js`. The 006 compliance-engine migration is required because migration 012 alters `eazinvoice_compliance_tasks`. Later migrations 022 and 032 add broader RLS/capability infrastructure but are not prerequisites for the repository's membership query and should not be silently substituted for it.

## Actual authorization source

`apps/api/src/postgres-identity-repository.js` resolves access through:

- `eazinvoice_users` for identity lookup;
- `eazinvoice_businesses` for active canonical companies;
- `eazinvoice_team_members` for `accepted_user_id`, `business_id` and `status = 'active'`.

`resolveAuthorizedBusiness(userId, businessId)` requires all three conditions and rejects missing or inactive membership. `withAuthorizedBusiness()` performs the lookup before invoking the callback and rolls back on failure.

No group-company table or automatic group-wide authorization contract was found. Group access must therefore remain BLOCKED unless an existing membership row independently authorizes the selected business.

## Migration and privilege findings

- All required files are local, repository-owned SQL.
- The chain writes to `eazinvoice_migrations` and therefore requires the disposable bootstrap/admin role during setup.
- Migrations 027 and 032 create restricted roles and functions; they are not required for the minimal identity repository fixture but are required for broader production authorization acceptance.
- Migration 022 configures broad application RLS and references many later tables; applying it without its complete dependency chain is unsafe.
- No migration was executed in this audit.
- No production secrets or external services were identified as required by the minimal identity chain, but runtime execution still requires a disposable bootstrap role and a role-separation plan.

## Disposable execution plan

1. Create a fresh PostgreSQL 17 container with a unique ownership marker.
2. Apply 001, 003, 004, 005, 011 and 012 unchanged in order.
3. Create only synthetic users, businesses and active/inactive membership rows.
4. Apply the isolated KYC fixture and grant only the required runtime privileges.
5. Execute the adapter and repository against the synthetic database.
6. Test active membership, inactive membership, missing membership, explicit Company A/B selection and cross-company RLS.
7. Remove only the owned disposable container.

This plan must not be implemented by copying table definitions into a substitute fixture.

## Test matrix

| Scenario | Expected result | Status |
|---|---|---|
| User A active member of Company A | Authorization succeeds | Pending runtime execution |
| User A active member of Company B | Explicit Company B selection succeeds | Pending runtime execution |
| User B requests Company A | Denied before KYC transaction context | Pending runtime execution |
| Suspended membership | Denied | Pending runtime execution |
| Removed/missing membership | Denied | Pending runtime execution |
| Missing business selection | Denied | Pending runtime execution |
| Spoofed user/business request | Denied by adapter | Pending runtime execution |
| Group identifier without membership | Denied | Contract confirmed; runtime pending |

## Current blockers

- The shared harness does not yet execute the authentic identity migration chain.
- The identity migrations use the application's migration ledger and must be provisioned with a disposable setup role.
- D01/D02/D09 runtime acceptance is therefore not complete.
- Compliance-admin scope remains undefined and must remain disabled.

## Safety conclusion

The authentic migration plan is reproducible in principle, but runtime acceptance has not been executed in this phase. No production migration, database, Docker resource outside a future uniquely owned disposable container, provider, financial ledger or Phase 3E.2K resource was accessed.
