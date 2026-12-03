# Phase 3E.12X — Bank/Cash Ledger Identity Contract Correction

## Verdict

**READY FOR INDEPENDENT BANK/CASH LEDGER ACCEPTANCE**

The confirmed PostgreSQL book-projection defect has been corrected narrowly. Book projection no longer derives a ledger identity from the `1120`/`1110` account code. It now requires the persisted `bankAccountId`, validates that the account belongs to the authorized business, checks that its requested type matches bank versus cash, and resolves the exact persisted `ledger_account_id` before reading journal entries.

No Migration 025 mappings, ledger rows, journals, opening balances, bank accounts, reconciliation records, or production configuration were changed.

## Baseline and preservation

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- Expected baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- `HEAD` and `origin/main` remain at the expected baseline.
- Existing E2E, ownership, resolver, accounting, Android, reports, and unrelated worktree changes were preserved.
- No staging, commit, push, database write, migration execution, Expense posting, or deployment occurred.

## Implemented contract

`getBookEntries` now:

1. requires a non-empty persisted `bankAccountId`;
2. scopes that bank/cash row by authorized owner and business;
3. fails closed when the row or its `ledger_account_id` is missing;
4. requires the requested book type to match the persisted bank-account type;
5. resolves the exact persisted ledger account under the same business scope;
6. requires an active asset ledger with debit normal balance; and
7. reads journal entries by that exact ledger identity.

The API layer also forwards the validated workspace business as `companyId`. The old account-code selection (`cash -> 1120`, `bank -> 1110`) was removed from this projection path.

This preserves the intended distinction between default compatibility accounts and operational bank/cash ledgers. Account `1131` remains an operational cash ledger. No synthetic canonical account or Migration 025 mapping is created for it.

## Test results

- Focused identity, ownership, resolver, Expense, migration, and settlement-banking tests: **29 passed, 0 failed**.
- Lint: **passed**.
- Build/syntax checks: **passed**.
- `git diff --check`: **passed**; existing line-ending warnings only.
- Live PostgreSQL projection execution: **not run in this phase**; it remains for independent acceptance using the isolated database and approved elevated path.

The new focused tests cover persisted identity requirements, removal of code fallback, business scoping, type validation, and independence from Migration 025 roles. Existing regressions continue to cover Expense resolution, business ownership, legacy compatibility, bank reconciliation, settlement projection, and tenant isolation.

## Changed files for this package

Candidate changes from this phase:

- `apps/api/src/postgres-accounting.js`
- `apps/api/src/index.js`
- `tests/postgres-book-identity.test.js`
- `docs/eazinvoice-remediation-blueprint/236-phase-3e12x-bank-cash-ledger-identity-correction.md`

`apps/api/src/index.js` and the surrounding accounting files already contain earlier uncommitted Phase 3E.12 ownership/resolver work; no unrelated hunks were staged or committed. The exact diff boundary must be independently reviewed before any commit.

## Remaining acceptance requirements

Independent acceptance must verify against isolated PostgreSQL that:

- bank and cash rows use their persisted ledger IDs even when duplicate account codes exist;
- missing, invalid, cross-business, and incompatible references fail closed;
- valid legacy references remain usable;
- `1120` lineage is reported without manufacturing a mapping;
- `1131` remains a valid operational cash ledger without Migration 025 dependency;
- journals, opening balances, reconciliations, and historical totals remain unchanged; and
- no account-code fallback or duplicate ledger creation remains.

Migration 025 mapping remediation remains out of scope and unauthorized.

