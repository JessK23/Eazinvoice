# KYC-2F.26B — Identity RLS Migration Investigation

## Result

**KYC-2F.26B PASS — migration files and a safe disposable execution path were established.**

D02 remains **BLOCKED** until the relevant migrations are applied and the identity-RLS assertions execute successfully. No migration was applied in this phase.

## Migration inventory

### Migration 022

File: `database/migrations/022_production_data_integrity_rls.sql`

Purpose:

- Defines `eazinvoice_current_business_id()` and `eazinvoice_rls_bypass()`.
- Adds/backfills `business_id` on production-domain tables where present.
- Enables and forces RLS across the listed company-scoped tables.
- Creates tenant-isolation policies based on `app.business_id`.
- Adds the protected service-only policy for state documents.
- Records itself in `eazinvoice_migrations`.

It is additive in schema objects but operationally significant: it changes read/write visibility and requires compatible `business_id` data. It is not safe to treat as a harmless fixture-only migration for an existing populated database.

### Migration 032

File: `database/migrations/032_tenant_authorization_isolated_candidate.sql`

Purpose:

- Creates the isolated tenant runtime and broker roles if absent.
- Creates the capability-secret table and broker-only access policy.
- Creates capability issue/validation functions.
- Applies capability-based RLS to the listed company-scoped tables.
- Grants runtime/broker privileges and records itself in the migration ledger.

It is explicitly an isolated candidate migration and requires the identity tables, `business_id` columns, `eazinvoice_migrations`, `pgcrypto`, and the supported authorization sequence. It changes role, function, grant and RLS state; it must not be applied to the original or production database as part of this phase.

## Dependency assessment

The safe disposable sequence is the verified identity foundation followed by the authorization layers:

```text
001 → 003 → 004 → 005 → 006 → 011 → 012 → 022 → 025 → 032
```

The exact 022/032 ordering should be validated in the disposable database because both alter authorization state. Migration 022 establishes the business-context RLS helpers and policies; migration 032 adds capability-based tenant authorization and its broker/runtime roles. Migration 025 is already part of the verified local recovery sequence but is not a substitute for 022 or 032.

## Current disposable state

The approved database is `eazinvoice_kyc_test`, using restricted runtime role `eazinvoice_kyc_runtime`. The KYC harness has verified the local disposable identity/KYC setup and restricted-role behavior. The identity acceptance runner explicitly reports 022/032 as outside the currently verified six-migration identity subset; therefore their identity-table RLS behavior is not yet accepted.

The current fixture must not be considered production-equivalent merely because KYC tables have FORCE RLS. D02 specifically needs RLS on the authentic identity and company-scoped application tables, plus the actual authorization context and policy behavior.

## Exact D02 blocker

Blocked case: `D02-identity-table-rls`.

Required evidence:

- authentic identity tables and company membership records;
- 022 business-context helper and policy state;
- 032 capability/broker/runtime policy state, if that layer is part of the supported path;
- restricted runtime role without `BYPASSRLS`;
- authorized Company A access;
- denial of Company B, spoofed context, suspended membership and missing/expired authorization context.

This is a missing disposable-schema dependency, not evidence that the application authorization adapter is defective. The existing D01/D02 focused checks remain passing where their available identity subset is sufficient.

## Recommended authorized execution plan

1. Create a fresh disposable clone/rehearsal database rather than altering the retained test database in place.
2. Apply the supported prerequisite sequence through 012 and 025.
3. Apply 022 and inspect all affected RLS policies and `business_id` prerequisites.
4. Apply 032 only after its role/function/grant preflight succeeds.
5. Seed synthetic users, businesses and active/suspended/removed memberships.
6. Run D02 with the restricted runtime role and broker path where required.
7. Compare protected original-database counts and confirm no production or original-database connection was used.

Applying or rebuilding the disposable database requires separate execution authorization. This phase did not do so.

## Risks and rollback

- 022 can expose or hide rows depending on context and existing `business_id` values.
- 032 creates roles/functions and changes grants and RLS policies; it must not be run against the original database without a separately approved rehearsal and backup.
- A disposable rebuild is safer than attempting to undo mixed RLS/policy state in the retained test database.
- No rollback action was required because no schema or role was modified.

## Safety confirmation

- No migrations applied.
- No databases or roles created, deleted or modified.
- No production or original `eazinvoice` database accessed for writes.
- No RLS weakened or bypassed.
- D02 remains BLOCKED pending authorized disposable execution and assertion-level evidence.
