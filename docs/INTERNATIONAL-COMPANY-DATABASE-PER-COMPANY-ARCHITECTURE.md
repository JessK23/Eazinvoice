# EazInvoice — International Companies and Database-per-Company Architecture Review

Date: 2026-11-05  
Status: DESIGN / MIGRATION GATE — not implemented or runtime-verified

## Executive finding

EazInvoice currently uses a shared PostgreSQL database with company identifiers and RLS policies. That is not the same as a physically separate database per company. The requested database-per-company model therefore requires a controlled topology migration; it must not be introduced by changing a connection string or granting the current tenant role broader access.

The backend already contains partial country-aware KYC rules. The current web Business Profile, however, does not expose a country selector or the international document fields visible in the mobile flow. International-company onboarding is therefore not yet end-to-end complete.

Production KYC enforcement remains disabled and no runtime or production migration was performed for this review.

## Evidence inventory

### Existing and reusable

- `apps/api/src/profile-requirements.js` normalizes country values and distinguishes India, US and generic international requirements. Non-Indian companies can use registration/tax-ID/document alternatives rather than Indian PAN/GST rules.
- `apps/mobile/app.js` already renders a country selector, country tax/national ID, registration number, address proof and supporting-document inputs, and recalculates requirements when country or entity type changes.
- `apps/api/src/postgres-company-provisioner.js` provisions a logical company identity through the shared database using an idempotency key and the controlled bootstrap function. It does not provision a separate PostgreSQL database.
- Existing membership, business-ID authorization, accounting ownership checks and RLS are valuable controls to preserve during migration.

### Missing or incomplete

- `apps/web/access.html` has no country selector in the Business Profile form. Its current fields are primarily India-oriented (`gstNumber`, `registrationNumber`, `udyamNumber`, PAN and Aadhaar-last-four).
- `apps/web/access.js` has no country-driven international document rendering or routing. Its KYC identifiers are derived from Indian entity/legal-structure rules.
- No company database registry, per-company database credential reference, routing policy, provisioning state, cutover state or migration checkpoint was found in the inspected company provisioning path.
- No server-side resolver was found that maps an authorized `businessId` to a dedicated database target and rejects an unapproved target.
- No safe migration/cutover mechanism exists for moving an existing shared company from the current database into a dedicated database.

## Required policy model

Country is a persisted company attribute and must be resolved server-side. It must not be inferred from browser labels or used as a client-controlled KYC exemption.

| Company category | Required onboarding | Indian KYC |
| --- | --- | --- |
| Indian company | Applicable Indian identifiers and authoritative verification | Required |
| International company | Country-specific legal registration, tax/identity, address and supporting documents | Not required unless a later policy explicitly requires it |
| Indian freelancer/consultant/contractor | Existing personal requirements and lawful evidence handling | Required |
| Group of companies | Each constituent company has its own country, legal structure and requirements | Per constituent company |

International exemption means “not subject to Indian KYC,” not “automatically activated.” Profile completion, document sufficiency, review state and country-specific verification still gate access.

## Target architecture

### Control plane

The central control plane stores only what is needed to authenticate and route safely:

- users, sessions and roles;
- company registry and immutable `businessId`;
- memberships and explicit company selection;
- subscription/entitlement metadata;
- country, entity type and legal-structure classification;
- provisioning state, migration state and database identity;
- secret-manager references, never raw database passwords;
- audit records and intercompany workflow metadata.

### Company data plane

Each company database contains that company’s operational data: invoices, ledgers, customers, vendors, payments, company documents, company-scoped KYC evidence and settings. A company database must not contain another company’s operational records.

The application must obtain a connection only after the authenticated server has authorized the requested `businessId` against the control-plane membership. The browser never supplies a host, port, database name or credential.

### Routing contract

The server-side route should be equivalent to:

1. Authenticate the user.
2. Require an explicit selected `businessId`.
3. Verify membership, role and requested operation in the control plane.
4. Load the immutable database target by `businessId`.
5. Fetch credentials by secret reference.
6. Verify target identity (`businessId`, database identity and schema version) after connecting.
7. Set the database tenant context and execute only authorized operations.
8. Close or safely return the company-scoped pool.

Missing registry entries, mismatched target identity, suspended provisioning, cross-company requests or client-supplied connection data must fail closed.

RLS remains useful as defense in depth during migration, but it is not a substitute for physical database separation.

## Provisioning design

Provisioning must be an idempotent, auditable state machine:

`requested → database_created → schema_applied → identity_verified → ready → active`

Failure states must retain a sanitized diagnostic and support retry by idempotency key. The service must:

- create a uniquely owned database and role;
- apply canonical migrations in order;
- create the least-privilege runtime role and separate migration/admin role;
- verify schema, database identity and ownership labels;
- register the target only after verification;
- never adopt an existing database or reuse an unverified target;
- support cancellation and ownership-verified cleanup before activation.

No production provisioning should occur until this state machine has offline tests and a separately authorized isolated runtime test.

## Legacy `eazinvoice_state_documents`

`database/migrations/002_postgres_state_document.sql` creates a global state table keyed by `state_key`. `apps/api/src/postgres-state.js` reads and writes it. `database/migrations/022_production_data_integrity_rls.sql` applies FORCE RLS and a service-only policy based on `eazinvoice_rls_bypass()`.

This table is not a safe tenant-runtime dependency for the new topology. The Attempt 10 failure (`permission denied for table eazinvoice_state_documents`) correctly exposed that the restricted runtime role must not receive blanket access.

Before company cutover, state must be classified:

- control-plane state moves to a service-owned control-plane store/table;
- company operational state moves into the company database and becomes company-scoped;
- derived/cache state is rebuilt or discarded according to a documented replay policy;
- no tenant runtime connection is granted unrestricted access to the legacy global table.

The compatibility approach should be a narrow service API or an explicit per-company state table with ownership constraints, not a broad `GRANT`.

## Groups and intercompany payments

Group membership does not imply shared operational storage. Each constituent company retains its own database, country and KYC/document policy. Selecting a group must resolve to a specific constituent `businessId` before any financial read or write.

Intercompany payments should be a control-plane-orchestrated workflow:

- authorize both source and destination companies independently;
- create an idempotency key and immutable request;
- post an outbound record in the source database and an inbound record in the destination database;
- use an explicit pending/settled/failed/reversed state machine and reconciliation job;
- do not assume a distributed transaction across databases without a separately reviewed implementation.

## Shared-to-dedicated migration plan

No migration is authorized by this review. The safe future sequence is:

1. Inventory all company-owned rows, documents, references and cross-company relationships.
2. Classify control-plane versus company-plane data, including state documents.
3. Provision one isolated target database for one non-production company.
4. Apply canonical schema and verify role/RLS policies.
5. Copy data with a stable company filter and immutable source snapshot.
6. Validate row counts, checksums, foreign keys, financial balances, document references and authorization tests.
7. Run shadow reads and compare results.
8. Freeze writes briefly, copy the delta, verify again and atomically change the control-plane route.
9. Retain a tested rollback route and source snapshot.
10. Repeat company by company, with explicit approval and an operational recovery plan.

Existing users, invoices, ledgers, subscriptions and documents must remain intact. No “default company database” fallback is acceptable after cutover.

## Required offline acceptance coverage

Before implementation approval, add tests for:

- India versus international requirement resolution;
- country selector persistence and reload;
- international documents required without Indian KYC;
- mixed-country group companies with independent requirements;
- explicit company selection and server-side routing;
- rejection of client-supplied database targets;
- rejection of cross-company reads/writes;
- provisioning idempotency, ownership and failure recovery;
- secret-reference use and credential redaction;
- admin denial without explicit company membership;
- intercompany authorization and idempotency;
- legacy state access through a service boundary only;
- shared-to-dedicated migration checksums and rollback;
- frontend/backend agreement on activation requirements.

## Decision and blockers

Current classification: **NOT READY for database-per-company implementation or production migration.**

The immediate blockers are:

1. Add/recover the international company flow in the web profile, including country selection and country-specific document requirements.
2. Define the control-plane registry and routing/security contract.
3. Resolve the legacy global state dependency without broadening tenant-role privileges.
4. Build and test the provisioning and migration state machines in an isolated environment.
5. Reconcile group/intercompany workflows with per-company storage.

KYC-4B Attempt 11 should remain on hold until the shared-versus-dedicated architecture decision and the legacy state boundary are resolved. The existing KYC-4B runner validates a disposable shared PostgreSQL rehearsal and does not prove database-per-company behavior.

Files changed in this review: this design document only. No database, Docker resource, application configuration, migration, provider, production or deployment changes were made.
