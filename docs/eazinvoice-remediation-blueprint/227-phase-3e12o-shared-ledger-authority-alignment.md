# Phase 3E.12O — Shared Ledger Authority Alignment

## Scope

This package implements the smallest confirmed correction for the Phase 3E.12I browser blocker. It does not migrate or delete ledger rows, alter Migration 025 mappings, rewrite journals, change account calculations, or modify Customer/Vendor behavior.

## Implementation

Added `apps/api/src/ledger-authority.js` with a shared state-backed resolver that:

- requires an authorized business scope;
- accepts an exact preserved state account identity;
- accepts a canonical `owner:business:accountCode` identity only when owner and business match;
- maps that canonical identity to exactly one active preserved state account;
- rejects missing, cross-business, mismatched, duplicate, or ambiguous identities;
- validates account type, normal balance, and optional role separately.

Updated `apps/api/src/store.js` so Expense account and actual bank/cash ledger resolution use this authority. The direct-paid Expense journal remains:

- Debit: Expense ledger account
- Credit: selected actual Bank/Cash ledger account

The existing bank fixture IDs and their historical ledger references are unchanged.

## Regression coverage

Added tests covering:

- canonical business account ID resolving to the preserved legacy state identity;
- cross-business canonical account rejection;
- existing Expense atomicity, idempotency, cash sufficiency, reversal, reconciliation, authorization, and balanced-journal behavior.

## Verification

- Focused suite: **18 passed, 0 failed**
- Syntax checks: **passed**
- `git diff --check`: **passed**
- PostgreSQL data changes: **none**
- Staging/commit/push: **not performed**
- Deployment: **not performed**

## Boundary and limitations

This correction aligns the confirmed Expense and bank/cash funding resolution boundary. Provider settlement, opening-balance, reconciliation, and reporting consumers were inspected and are not changed speculatively here; their independent acceptance must verify that they use compatible business-scoped identities before any broader migration is considered.

## Verdict

**READY FOR INDEPENDENT SHARED LEDGER AUTHORITY ACCEPTANCE**

