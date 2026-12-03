# Company Data Plane Module Migration Matrix

## Assessment

The company-data-plane boundary exists and is tested, but the application is not yet fully migrated. `createServer()` still creates the legacy `createApi({ store, ... })` surface, while selected PostgreSQL repositories and projection/sync services operate alongside it. A bulk switch would risk split-brain reads, duplicate writes, and accounting divergence.

## Current matrix

| Module | Current authority | Company boundary | Status |
|---|---|---|---|
| Authentication and identity | Control-plane repositories / runtime store | User-scoped | Preserve in control plane |
| Company membership and subscriptions | Control-plane repositories plus runtime compatibility | Business checks present; resolver integration incomplete | Partial |
| Sales invoices | Legacy API/store with PostgreSQL projections/syncs | Application checks vary by route | Not migrated |
| Credit/debit notes | Legacy API/store | Route-level checks | Not migrated |
| Customer payments and allocations | Legacy API/store with PostgreSQL reporting/projection paths | Route-level company checks | Not migrated |
| Purchase orders | Legacy API/store with projection sync | Route-level checks | Not migrated |
| Vendor bills and supplier payments | Legacy API/store | Route-level checks | Not migrated |
| Expenses | Legacy API/store with PostgreSQL financial services | Route-level checks | Not migrated |
| Journals and ledger | Existing PostgreSQL repositories/services plus legacy API surface | Direct repository paths exist; complete API cutover not proven | Partial; must precede posting cutover |
| Reports | Derived from runtime state and/or PostgreSQL projections according to configuration | Fail-closed PostgreSQL report modes exist | Partial |
| Bank/cash and reconciliation | Existing accounting modules and PostgreSQL projections | Company IDs are present in relevant paths | Not fully migrated |
| Customers and vendors | Runtime store and core-table projections | Company fields exist; unified resolver not wired | Not migrated |
| Documents and audit history | Dedicated document/audit services and state paths | Company scoping varies by service | Partial |
| Background jobs and provider recovery | Runtime API plus PostgreSQL event repositories | Explicit company context not universal | Not migrated |

## Implemented boundary

`apps/api/src/company-data-plane.js` now requires a restricted pool, authenticated actor, canonical company context, authorization, and transaction-local `business_id`/`actor_user_id` settings. The KYC bootstrap can construct it from the tenant pool. The global-state service is prohibited from company operational writes.

## Blocking dependency

The remaining work is a module-by-module cutover beginning with journal/ledger persistence, then invoice and payment posting, followed by purchases, expenses, reports, and background jobs. Each cutover needs route-level integration tests proving durable writes, idempotency, balanced journals, company isolation, and no legacy fallback.

Physical database-per-company routing is not implemented or runtime-verified. No production migration or KYC-4B runtime attempt was performed.
