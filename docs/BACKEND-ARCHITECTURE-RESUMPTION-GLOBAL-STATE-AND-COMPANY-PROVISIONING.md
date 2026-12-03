# EazInvoice Backend Architecture Resumption

Status: **PARTIAL — design gate identified; no runtime or production migration performed**  
Date: 2026-11-05

## Confirmed root cause

`createServerAsync()` enters the PostgreSQL path and calls `createPostgresPersistenceAdapter()`. That adapter immediately calls `loadAuthoritativeStateFromPostgres()`, which reads `eazinvoice_state_documents` through the global PostgreSQL state implementation.

The table is protected by FORCE RLS and a service-only policy in migration 022. The restricted tenant runtime role is correctly denied. Therefore the Attempt 10 startup error is not a missing tenant grant; it is an architectural coupling between tenant application startup and a global state service.

Granting `eazinvoice_tenant_runtime` broad access, enabling an RLS bypass, or using administrator credentials would weaken the intended boundary and is rejected.

## Current architecture

Implemented today:

- Shared PostgreSQL persistence with `businessId` ownership and RLS defense in depth.
- Explicit membership/company authorization in the API.
- Logical company provisioning through `postgres-company-provisioner.js` and migrations 026–031.
- Indian authoritative KYC and international manual-document review.
- Disposable KYC-4B provisioning and cleanup infrastructure.

Not implemented:

- A separate control-plane connection for global state.
- A company database registry containing trusted database references.
- Physical database-per-company provisioning and routing.
- Shared-to-dedicated migration and rollback.

## Required separation

### Control plane

Owns users, sessions, company registry, memberships, subscriptions, provisioning state, routing references, review metadata and global state. It is accessed only through explicitly authorized service code.

### Company data plane

Owns invoices, ledgers, customers, vendors, payments, company documents, company settings and company-scoped verification records. Tenant runtime connections must be limited to the selected company database.

The browser supplies only an explicit company identifier. It never supplies a database URL, host, port, credential or schema name.

## Safe implementation boundary

The next implementation should introduce an explicit global-state service dependency:

```text
createServerAsync({
  tenantPool,
  globalStateService,
  sessionAdapter,
  ...
})
```

The tenant application must not initialize `postgres-state.js` directly. The global service may load or mutate global state using its own tightly scoped connection, while tenant requests receive only company-scoped repositories. In acceptance mode, omitting the global-state dependency must fail closed; silently falling back to the tenant pool is prohibited.

This boundary should be implemented before adapting KYC-4B. KYC-4B currently exercises the shared PostgreSQL model and cannot prove database-per-company isolation.

## Company registry and provisioning foundation

The existing `eazinvoice_company_provisionings` table is a logical provisioning registry, not a physical database registry. It should be extended only after schema and privilege review with fields equivalent to:

- canonical `business_id`;
- lifecycle state;
- database identity fingerprint;
- secret-manager reference, never a password;
- schema/migration version;
- provisioning idempotency key and request fingerprint;
- last verified-at timestamp;
- failure code and sanitized detail.

Provisioning state should be:

`requested → database_created → schema_applied → identity_verified → ready → active`

Partial failures must retain ownership metadata and permit verified cleanup or recovery. Existing databases must never be adopted implicitly.

## Routing contract

1. Authenticate the user.
2. Require an explicit selected `businessId`.
3. Verify membership and operation permission in the control plane.
4. Resolve the trusted database reference by canonical company ID.
5. Retrieve credentials through a secret reference.
6. Connect and verify database identity and schema version.
7. Execute only company-scoped work.
8. Prevent pool reuse across company IDs.

Missing context, unauthorized membership, target mismatch, suspended provisioning and ambient database fallback must fail closed.

## Global state handling

`eazinvoice_state_documents` currently stores a broad serialized state snapshot and is used by `postgres-state.js` for reads and writes. It must not be exposed to tenant runtime roles. The migration path is:

1. Classify each state collection as control-plane, company-plane, derived cache or obsolete.
2. Move control-plane collections behind the global-state service.
3. Move company-owned collections into company databases with ownership checks.
4. Keep immutable audit history and migration checkpoints.
5. Remove tenant startup dependency on the global snapshot.

No global table should be copied into every company database without classification; doing so would recreate cross-company data exposure.

## Intercompany boundary

Intercompany payments require two separately authorized company contexts. Use an idempotent request and a pending/settled/failed/reversed workflow with reconciliation. Do not perform unreviewed distributed writes across company databases.

## Required offline acceptance

Before runtime authorization, add or complete tests for:

1. Tenant startup without global-state access.
2. Authorized global-state service access.
3. Missing global-state dependency rejection in acceptance mode.
4. No tenant-pool fallback to global state.
5. Registry authorization and target identity verification.
6. Provisioning idempotency and partial-failure recovery.
7. Company A/B routing isolation.
8. Unauthorized company selection rejection.
9. Pool-cache separation by company ID.
10. No ambient database fallback.
11. Indian KYC unchanged.
12. International manual review unchanged.
13. Intercompany authorization and reconciliation boundaries.

## Decision

Classification: **PARTIAL / NOT READY FOR KYC-4B ATTEMPT 11**.

The precise blocker is the missing global-state service boundary. The next implementation phase should introduce and test that dependency, then separately build the physical company-database provisioning and routing engine. No production data, Docker resources, existing databases, KYC providers or deployment targets were accessed or changed by this review.
