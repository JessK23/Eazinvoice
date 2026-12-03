# Phase 3E.16V — Final Baseline Reconciliation

## Verdict

**NO-GO — GLOBAL POSTGRESQL BASELINE STILL REQUIRES APPROVED SERVICE INSPECTION**

## Historical reconciliation

The apparent reversal discrepancy is resolved by the existing acceptance evidence:

- `exp_0010`: ₹700 cash Expense, reversed by `exprev_0004`.
- `exp_0012`: ₹9,500 cash Expense, intentionally recorded, funded by `bacc_0014`, journal `ajrnl_0018`, and preserved unchanged.

Report 266 explicitly documents that `exp_0012` was financially valid and that its rejection expectation was incorrect after the prior ₹700 reversal restored cash to ₹10,000.

## Approved balance path

The application’s read-only balance authority is `/accounting/summary?businessId=biz_0020`. `/accounting/accounts` returns account definitions, and `/bank/accounts` returns account metadata/opening balances; neither is sufficient to establish current available balances.

## Current evidence

Authenticated API reads confirmed `usr_0020`, `biz_0020`, `bacc_0013`, `bacc_0014`, `acct_0153`, `acct_0154`, `expcat_0001`, and Expenses `exp_0009` through `exp_0012`. Repository evidence records the expected current balances of ₹17,850 bank and ₹500 cash, but the latest run has not yet captured those values through `/accounting/summary`.

The global PostgreSQL state/version and physical counts remain unavailable through the uncontexted runtime SQL role because forced RLS hides them. They must be obtained through the existing approved service inspection path; zero rows must not be interpreted as absence.

## Decision

Remain NO-GO until the authenticated accounting summary confirms the balances and an approved service inspection confirms state version `60`, 365 records, 200 ledgers, 18 journals, and 38 journal lines. No financial retry occurred.
