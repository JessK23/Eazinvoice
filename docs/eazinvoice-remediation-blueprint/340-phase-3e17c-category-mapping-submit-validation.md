# Phase 3E.17C — Category Mapping Submit Validation Correction

## Confirmed root cause

The first mapping correction fixed the linked-ledger display but not the submit-time guard. The form selected the canonical PostgreSQL ledger ID for account `5100`, while the category retained its legacy state identifier. The submit handler still compared the selected canonical ID directly with `selectedCategory.defaultLedgerAccountId`, causing the false validation error.

## Correction

Added one shared `resolveExpenseCategoryLedger()` browser helper. It first matches the persisted category ID and then safely reconciles the category’s business-scoped ledger code with the PostgreSQL ledger list. Both display rendering and submit validation now use the resolved ledger object, and the payload continues to send the canonical ledger ID.

## `/books` responses

The `/accounting/books` 400 responses are a separate read-path issue. The route resolves a persisted bank/cash ledger identity and can reject when the requested book/account context is incomplete or inconsistent. They are not the source of the category error, which is raised by the browser submit guard before the Expense mutation request.

## Validation

- Focused category-mapping regression: passed.
- JavaScript syntax validation: passed.
- No financial retry or database mutation performed.

## Verdict

**READY FOR FRESH BASELINE PREFLIGHT — acceptance retry remains blocked until the current local balances and absence of a prior acceptance Expense are independently verified.**

