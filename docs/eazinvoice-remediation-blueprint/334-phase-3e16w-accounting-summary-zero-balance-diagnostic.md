# Phase 3E.16W — Accounting Summary Zero-Balance Diagnostic

## Scope and safety

This was a read-only source and architecture diagnostic. No database writes, fixture changes, RLS changes, acceptance retry, commit, push, or deployment were performed.

## Finding

The zero summary is a reporting/projection discrepancy, not evidence that the authenticated API lost the historical records.

`GET /accounting/journals` delegates to `getJournalEntries()`, which reads `eazinvoice_journal_entries` for the authorized `business_id`.

`GET /accounting/summary` delegates to `getAccountingSummary()` and then `syncAccountingFoundation()`. That path:

1. calls `ensureDefaultAccounts()`;
2. synchronizes invoice and purchase-order projections; and
3. calculates the trial balance from `eazinvoice_ledger_accounts` joined to `eazinvoice_ledger_entries`.

The trial-balance query is in `apps/api/src/postgres-accounting.js` (`trialBalance`). It filters ledger accounts by `owner_user_id`, optionally by `business_id`, and sums only `eazinvoice_ledger_entries`. It does not derive balances from `eazinvoice_journal_entries` or from the Expense records stored in the authoritative state projection.

Therefore, the journal endpoint can return posted journal headers while the summary returns zero when the ledger-entry projection is empty, stale, or does not contain the Expense/opening-balance state represented by the journal/state projection.

## Additional defect: GET is not read-only

`syncAccountingFoundation()` invokes `ensureDefaultAccounts()` and projection synchronizers from the summary GET path. Those routines contain INSERT/UPSERT/UPDATE/DELETE operations, including derived ledger transaction replacement. This violates the expected read-only behavior of an accounting summary request and makes the endpoint unsuitable as a baseline-inspection primitive until corrected or isolated behind an explicitly controlled synchronization operation.

## Available-funds authority

The Expense funding guard is implemented in `apps/api/src/store.js` through `availableFundingMinor()` and `enforceFundingExpenseAvailability()`.

It resolves the selected persisted bank/cash ledger identity, selects posted journals for the authorized business through the expense date, sums the ledger's debit-minus-credit journal lines, and uses the opening balance only when no opening-balance journal exists. This is the relevant business rule for overdraft rejection. The current summary response does not prove that this calculation returns ₹17,850 and ₹500; those values remain unverified until the authorized service path exposes and reconciles them.

## Data integrity conclusion

The authenticated API evidence establishes that `usr_0020` can read `biz_0020`, bank/cash accounts `bacc_0013`/`bacc_0014`, ledgers `acct_0153`/`acct_0154`, Expenses `exp_0009`–`exp_0012`, and historical journal `ajrnl_0018`. It also establishes that `exp_0010` is the historically reversed Expense (`exprev_0004`) and `exp_0012` is recorded, not reversed. This is consistent with the previously documented cash sequence and does not justify modifying historical records.

The API response does not independently establish current bank/cash balances, global state version, or the calibrated counts. Direct runtime-role SQL is not sufficient because forced RLS hides the protected rows without the application’s approved authenticated/service inspection context.

## Root cause

The summary is using a different and incomplete accounting source from the journals/Expense path: it sums the ledger-entry projection, while the visible historical accounting evidence is in journal/state projections. The summary also performs synchronization writes during GET. This is a confirmed reporting/projection design defect or incomplete projection state, not a confirmed loss of financial data.

## Minimal correction proposal — not implemented

1. Make summary reads side-effect free; move synchronization into an explicit controlled operation.
2. Define one authoritative reporting source and reconcile journal headers/lines, Expense state, and ledger-entry projections under the authorized business context.
3. Ensure the trial balance includes the same posted journal/ledger identity used by Expense funding and reporting, with explicit status/date/business filters.
4. Add read-only acceptance tests proving non-zero opening balances, historical Expense effects, reversal effects, balanced totals, and tenant isolation.
5. Expose or reuse the approved service-authoritative inspection path for global state/version and count verification; do not use an ad-hoc RLS bypass.

## GO / NO-GO

**NO-GO — accounting summary and available-balance baseline are not reconciled.**

Do not run the ₹250 posting/reversal or ₹501 rejection acceptance sequence until the summary/projection path is corrected or independently reconciled and the approved service path verifies the actual available bank and cash balances.

