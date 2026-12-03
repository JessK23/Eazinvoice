# EazInvoice PostgreSQL Privilege Operation Matrix

Date: 2026-10-31
Branch: `eazinvoice/database-integration`
Status: design and trace baseline; no privilege changes applied

## Current roles

| Role | Intended scope | Current assessment |
|---|---|---|
| `eazinvoice_tenant_runtime` | Tenant-scoped application operations | Too broad: direct CRUD on 49 tables |
| `eazinvoice_tenant_broker` | Capability issuance and tenant identity reads | Narrower; requires function review |
| `eazinvoice_session_lifecycle` | Authoritative session lifecycle | SELECT/INSERT/UPDATE on session registry |
| `eazinvoice_session_registry_owner` | Session table owner | NOLOGIN owner role |
| `eazinvoice_provisioner` | Provisioning entry point | Must remain separate from ordinary runtime |
| `eazinvoice_bootstrap_owner` | SECURITY DEFINER bootstrap owner | NOLOGIN owner role |

## Operation map

| Operation family | Observed SQL source | Required authority | Status |
|---|---|---|---|
| Tenant reads | `postgres-core-sync.js`, API queries | Tenant read capability + RLS | Needs complete route map |
| Customer/vendor maintenance | `postgres-core-sync.js` | Scoped tenant write | Needs endpoint-to-SQL mapping |
| Invoice and expense writes | `postgres-core-sync.js`, accounting services | Accounting service authority | Needs balance-preservation tests |
| Journal posting/reversal | `postgres-accounting.js`, `postgres-financial-sync.js` | Dedicated accounting authority | High risk; not safe to revoke yet |
| Banking/reconciliation | `postgres-financial-sync.js` | Banking service authority | Needs mutation inventory |
| Tax/compliance | `postgres-financial-sync.js` | Tax service authority | Needs mutation inventory |
| Membership/invitations | `postgres-core-sync.js`, invitation migration | Membership authority | Needs permission matrix |
| Subscriptions/entitlements | `postgres-core-sync.js`, reconciliation scripts | Entitlement authority | Needs billing regression tests |
| Company provisioning | migrations `027–031` | Provisioner/bootstrap roles | SECURITY DEFINER review required |
| Session lifecycle | `session-store.js`, migration `034` | Session lifecycle role | Separate from tenant runtime |
| State synchronization | `postgres-state.js`, `postgres-financial-sync.js` | Sync service authority | Contains bulk deletes; cannot revoke blindly |

## Safe hardening sequence

1. Introduce read/write/service role definitions without changing existing grants.
2. Add operation-specific authorization functions with fixed SQL and safe `search_path`.
3. Move one operation family at a time behind its service authority.
4. Run positive and cross-company negative tests for that family.
5. Revoke only the privileges proven unnecessary for that family.
6. Register the forward-only correction in the migration manifest only after all affected regression tests pass.

## Migration 035 design gate

Migration 035 must not be written until the operation map is complete. It should be forward-only, preserve prior ledger keys, create dedicated non-login owners, revoke PUBLIC execution, and avoid data transformations. It must not revoke broad tenant-runtime privileges that are still used by synchronization or accounting code.

## Current decision

Privilege hardening remains BLOCKED for implementation because the application still contains direct bulk writes and deletes whose required service identity has not been proven. No migration or production grant was changed by this review.
