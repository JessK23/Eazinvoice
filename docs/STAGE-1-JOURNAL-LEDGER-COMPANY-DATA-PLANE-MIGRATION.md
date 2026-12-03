# Stage 1 — Journal and General Ledger Company Data Plane Migration

## Result

**PARTIAL — concrete journal/ledger PostgreSQL operations are now routed through the authorized company data plane when the application is composed with one.**

This stage did not execute Docker, PostgreSQL, KYC-4B, migrations, providers, production configuration, or deployment.

## Implemented

- `createServerAsync()` passes its explicit `companyDataPlane` into the API façade.
- `createApi()` carries that plane into the validated accounting workspace context.
- PostgreSQL accounting reads and writes use `companyDataPlane.transaction(...)` when present, including:
  - accounting summary and trial-balance data;
  - ledger account listing and creation;
  - journal listing and posting;
  - bank/cash book projections;
  - GST ledger summary;
  - account ledger entries.
- Accounting-authority migration checks use the same company-scoped transaction path.
- The existing balanced-journal validation, account ownership checks, idempotent financial-event write, atomic transaction boundary, and business/company columns were preserved.
- The legacy direct PostgreSQL transaction remains only as compatibility behavior when no company data plane is supplied; the acceptance composition supplies the plane explicitly.
- In company-data-plane mode, the legacy event-ledger fallback and manual journal store path now fail closed.
- Trial-balance and general-ledger report requests now use the PostgreSQL accounting repository in company-data-plane mode; unmigrated report types fail closed instead of returning legacy totals.

## Security behavior

The accounting path now requires the validated business context and authenticated actor before the company-data-plane transaction opens. The plane performs authorization before opening its transaction and establishes company-scoped PostgreSQL context. No global-state pool is used for accounting operations.

## Verification

- Syntax checks passed for `postgres-accounting.js`, `index.js`, and `server.js`.
- Focused accounting/company-data-plane suite: **15/15 PASS**.
- `git diff --check`: passed with existing line-ending warnings only.

## Remaining Stage 1 blockers

This is not a full operational-module migration yet. The following remain outside this change and must be audited or migrated before Stage 1 can be marked complete:

- report endpoints that still build from the legacy in-memory state path;
- accounting event-ledger integration where the separate repository is not available;
- opening balances, periods, bank/reconciliation, and year-end operations;
- legacy accounting callers that do not yet receive `companyDataPlane`;
- invoice, payment, purchase, expense, banking, period, opening-balance and year-end operations;
- runtime PostgreSQL proof under restricted roles.

Invoices, payments, purchases, expenses, provider flows, and KYC-4B runtime execution were intentionally not changed.

## Readiness

**Not ready for Stage 2 or production activation.** First complete the remaining Stage 1 accounting/reporting paths and run the separately authorized PostgreSQL acceptance for the actual application composition.
