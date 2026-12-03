# Stage 1B — Accounting Foundation

## Result

**PARTIAL — accounting-period PostgreSQL operations are connected; opening-balance creation, period-readiness and several financial-event/reconciliation operations remain incomplete.**

No Docker, PostgreSQL runtime, production database, provider, commit or deployment action was performed.

## Implemented

- Added `apps/api/src/postgres-accounting-foundation.js` using the existing `eazinvoice_accounting_periods`, `eazinvoice_accounting_period_history`, and opening-balance tables.
- Company-scoped period listing and create-or-retrieve operations use the explicit company data plane.
- Period status transitions use the company transaction and append period history.
- Opening-balance listing reads company-scoped PostgreSQL records and their details.
- API routes now await asynchronous PostgreSQL period/opening-balance reads.
- PostgreSQL mode fails closed for legacy period readiness, opening-balance creation/update, and unmigrated event-ledger operations rather than returning legacy state.

## Verification

- Syntax checks passed for the new repository and modified API/server files.
- Focused accounting/company-data-plane regression: **18/18 PASS**.
- `git diff --check`: passed with existing line-ending warnings only.

## Remaining blockers

- Opening-balance creation and journal posting are not yet connected atomically.
- Period readiness and concurrent closed-period posting validation remain legacy-backed and therefore fail closed in PostgreSQL mode.
- Financial event repository integration and source-to-journal reconciliation remain incomplete.
- Journal reversal and full journal-line/general-ledger retrieval need explicit API coverage.
- Real PostgreSQL acceptance remains outstanding.

Stage 2 invoice/payment migration must not begin until these dependencies are completed and tested together.
