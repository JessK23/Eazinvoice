# Stage 1E Continuation — Application/Data-Plane Boundary Audit

## Current classification

**PARTIAL — runtime acceptance remains blocked.**

This audit is read-only. No PostgreSQL, Docker, Render, migration or HTTP runtime execution was performed.

## Confirmed application path

`createServerAsync()` accepts an explicit PostgreSQL pool and constructs the PostgreSQL persistence adapter. It also passes `companyDataPlane` into `createApi()`.

However, `createApi()` still creates or accepts a legacy `store` and retains it for most API methods. The company data plane is selected only in specific accounting branches.

Confirmed PostgreSQL/company-data-plane branches include accounting summaries, journals, ledger transactions, reconciliation, journal reversal, accounting periods and opening-balance creation.

Confirmed remaining legacy-store usage includes users, businesses, subscriptions, invoices, purchases, vendor bills, expenses, reports and other financial/supporting operations. Some reporting branches also continue to call legacy store methods when the PostgreSQL-specific path is unavailable.

## Consequence for Stage 1E

The real application can be started with explicit PostgreSQL dependencies, but this alone does not prove that the complete acceptance workflow avoids the legacy financial store. A runtime PASS must either:

1. exercise only the explicitly migrated accounting routes and prove every read/write/reporting dependency stays on PostgreSQL, or
2. complete the relevant legacy-store migration before claiming a broader accounting acceptance.

The acceptance harness must not silently treat the presence of a PostgreSQL pool as proof of migration.

## Required next implementation

- Add an acceptance-mode legacy financial-store guard/instrumentation layer.
- Trace each Stage 1E HTTP operation through `createApi()` to its repository/data-plane call.
- Fail the acceptance if an accounting operation invokes a legacy financial-store method.
- Bind real role-scoped query factories and effective grant/RLS probes.
- Complete Company A and Company B identity/membership/accounting fixtures.
- Complete committed-state, trial-balance and reconciliation assertions.
- Complete independent HTTP/database sessions, rollback fault injection and concurrent reversal verification.

## Evidence status

- Offline bootstrap tests: 10/10 PASS.
- Runtime PostgreSQL acceptance: not executed.
- Legacy-store exclusion: not yet proven.
- Production activation: NO-GO.
