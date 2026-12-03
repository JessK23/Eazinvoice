# KYC-2F.26F — Migration 032 and D02 Identity-RLS Acceptance

## Result

- Role provisioning: **BLOCKED**
- Migration 032: **NOT EXECUTED**
- D02 acceptance: **BLOCKED**
- Production automated KYC: **NO-GO**

## Preflight finding

The authorized rehearsal database is `eazinvoice_kyc_rls_rehearsal`. The protected databases are `eazinvoice` and `eazinvoice_kyc_test`.

Read-only catalog inspection showed `datacl = NULL` for all three databases. In PostgreSQL this means the default database privileges apply, including `PUBLIC CONNECT` unless changed elsewhere by cluster policy.

Migration 032 creates LOGIN roles:

- `eazinvoice_tenant_runtime`
- `eazinvoice_tenant_broker`

If those roles were created as LOGIN roles under the current ACL state, they could connect to the protected databases through PUBLIC CONNECT. Preventing that would require changing the ACLs on `eazinvoice` and/or `eazinvoice_kyc_test`, which is outside the authorization and would modify protected resources.

The prompt requires strict isolation and explicitly forbids modifying protected databases or unrelated privileges. Therefore role creation was not safe to perform.

## Actions not taken

- No PostgreSQL roles created.
- No role attributes or privileges changed.
- Migration 032 not executed.
- No database ACLs changed.
- No D02 tests executed.
- No protected database writes.
- No production access.

## Required decision

One of the following separately approved isolation designs is required before proceeding:

1. A separate local PostgreSQL cluster/instance for the rehearsal, so the two roles cannot connect to protected databases; or
2. Explicit authorization to modify protected database CONNECT ACLs so the new roles can connect only to `eazinvoice_kyc_rls_rehearsal`; or
3. An approved non-LOGIN role/testing mechanism that preserves the required restricted-role evidence without granting cross-database login access.

The current authorization does not permit options 1–3 to be selected or executed automatically.

## Current acceptance baseline

The previous identity result remains **9 PASS / 0 FAIL / 2 BLOCKED**. D02 cannot be promoted from migration or policy inspection alone.

## Policy preservation

No manual approval or override capability was changed. No online provider was activated. The strict online-verification policy remains production **NO-GO** pending the separate policy-alignment workstream.

## Files changed

- `docs/KYC-2F.26F-MIGRATION-032-D02-IDENTITY-RLS-ACCEPTANCE.md`

No application, migration, database, role or privilege was modified.
