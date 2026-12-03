# Phase 3E.17C — Expense Category Ledger Mapping Fix

## Root cause

The Expense category `expcat_0001` carries the legacy state ledger identity, while the PostgreSQL ledger-authority endpoint exposes the canonical persisted identity for the same authorized business and account code `5100`.

The backend `resolveBusinessLedgerAccount()` explicitly supports this canonical-to-preserved-legacy relationship. The browser, however, required an exact ID match when selecting the category’s linked ledger. It therefore treated a valid `5100` mapping as invalid before the request reached the accounting mutation path.

## Correction

`apps/web/dashboard.js` now resolves the category’s linked ledger by exact persisted ID first, then by the category’s verified `ledgerAccountCode` and the business-scoped PostgreSQL ledger list. The selected value sent to the API remains the canonical ledger ID returned by the ledger authority.

No financial records, fixtures, RLS policies, write ceilings, or historical data were changed. No force-click or acceptance retry was performed.

## Regression validation

Added `tests/expense-category-ledger-browser-mapping.test.js` to verify the canonical-ID/code reconciliation path.

## Financial side effects

The failed browser submission stopped at client validation. No financial mutation was executed by this phase. Live database side-effect verification remains a local PowerShell responsibility.

## Verdict

**READY FOR CONTROLLED ACCEPTANCE RETRY — pending the separately authorized local run.**

