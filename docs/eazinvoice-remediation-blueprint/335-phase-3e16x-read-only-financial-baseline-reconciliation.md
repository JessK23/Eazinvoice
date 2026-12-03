# Phase 3E.16X — Read-Only Financial Baseline Reconciliation

## Scope

This phase performed static source reconciliation only. The summary endpoint was not called, no PostgreSQL mutation or projection rebuild was executed, and no Expense acceptance retry occurred.

## Authoritative paths

### Journals and historical Expense state

The authenticated `/accounting/journals` route calls `getJournalEntries()` in `apps/api/src/postgres-accounting.js`. That function reads `eazinvoice_journal_entries`, scoped by the authorized owner and `business_id`.

The authenticated Expense/history paths use the authoritative state projection containing Expenses, accounting journals, journal lines, bank accounts and ledger identities. This is why the API can expose `exp_0009`–`exp_0012` and `exprev_0004` even when the separate ledger-entry projection does not produce trial-balance amounts.

### Summary and ledger-entry projection

`/accounting/summary` calls `syncAccountingFoundation()`. Its `trialBalance()` query joins `eazinvoice_ledger_accounts` to `eazinvoice_ledger_entries` and sums only those ledger entries. It does not read `eazinvoice_journal_entries`/`eazinvoice_journal_lines` or the Expense state projection directly.

The observed all-zero summary is therefore explained if the ledger-entry projection is empty, stale, or incomplete relative to the journal/state projection. This is a confirmed source-level projection mismatch; it is not evidence that the historical journal records were deleted.

### Expense available-balance calculation

The direct Expense overdraft guard is in `apps/api/src/store.js` (`availableFundingMinor()` and `enforceFundingExpenseAvailability()`). It resolves the selected bank/cash account’s persisted ledger identity, filters posted journals and journal lines by business and date, and computes debit minus credit. It applies the opening balance only when no opening-balance journal exists.

This calculation is the correct policy authority for rejecting overdrafts. The current source inspection cannot independently prove that it returns exactly ₹17,850 and ₹500 in the live database because that requires the authenticated service inspection path.

## GET side effects

`syncAccountingFoundation()` performs these write-capable operations during `GET /accounting/summary`:

- `ensureDefaultAccounts()` issues INSERT ... ON CONFLICT DO UPDATE against `eazinvoice_ledger_accounts`.
- `syncInvoices()` and `syncPurchaseOrders()` call `replaceDerivedTransaction()`.
- `replaceDerivedTransaction()` deletes existing `eazinvoice_ledger_entries`, upserts `eazinvoice_ledger_transactions`, and upserts ledger-entry rows.
- `listAccounts()` calls `ensureDefaultAccounts()` again.

Thus the endpoint is not a genuinely read-only baseline mechanism. It must not be used for baseline verification until the synchronization work is removed from the GET path or isolated behind an explicitly controlled operation.

## Baseline and historical records

The available authenticated API evidence confirms the expected identities and historical records, including `exp_0010` reversed by `exprev_0004` and `exp_0012` recorded with journal `ajrnl_0018`. It does not independently verify the global version/count baseline or current ₹17,850/₹500 balances.

The source contains an internal `describePostgresState()` service function, but it uses the privileged transaction path and is not itself an approved user-facing read-only baseline contract. Direct runtime-role SQL is also insufficient under forced RLS without the application’s authorized tenant/service context. No new bypass was introduced.

Whether earlier summary GETs committed synchronization changes cannot be established from static inspection alone. It requires a separate read-only, service-authorized comparison of version, counts and content digests. No such comparison was executed in this phase.

## Minimal safe correction proposal

1. Make `GET /accounting/summary` side-effect free.
2. Move default-account and derived-projection synchronization to an explicit controlled operation.
3. Define one authoritative reporting source, or reconcile journal lines into the ledger-entry projection before reporting.
4. Add tests proving opening balances, Expense posting, reversal, non-zero trial balance, balanced totals, tenant isolation and zero writes for GET requests.
5. Provide a dedicated service-authorized, read-only baseline inspection operation that reports balances, version, counts and digests without changing state.

## Verdict

**NO-GO — authoritative balances and the global baseline remain unverified.**

Do not run the ₹250 Expense, reversal, or ₹501 cash-rejection acceptance sequence until a side-effect-free inspection path verifies the current balances and baseline, and the summary/projection discrepancy is either corrected or explicitly excluded from acceptance with evidence that Expense posting uses the reconciled authority.

