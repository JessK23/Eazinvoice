# Report 220 — Phase 3E.12H Isolated Bank/Cash Funding Fixtures

## Final verdict

**BLOCKED — ACCOUNT ELIGIBILITY DEPENDENCY**

The required funding fixtures were successfully created through supported EazInvoice application workflows in isolated PostgreSQL. However, the authenticated Expense form cannot load the ledger-account authority because `/accounting/accounts` fails with a PostgreSQL duplicate-key violation. The form therefore correctly fails closed with no selectable funding accounts. No Expense was created.

## Baseline and safety

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- Baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging: empty; no commit, push, deployment, or source/test modification.
- Database: isolated `eazinvoice_test` PostgreSQL instance.
- No direct SQL financial writes were performed. PostgreSQL queries were read-only verification only.
- The accepted E2E fixture correction and unrelated Android/worktree changes were preserved.

## Test business and supported provisioning

- Business: `biz_0014` (`P2C Alpha Books`)
- Owner: `usr_0014`
- Existing opening-balance set count before provisioning: 0
- Existing bank-account count before provisioning: 0

The following application-authorized operations were used:

1. `POST /bank/accounts` for a synthetic INR bank account.
2. `POST /bank/accounts` for a synthetic INR cash account.
3. `POST /accounting/opening-balances` for one immutable balanced opening journal.

No Expense or reversal was submitted.

## Fixture manifest

| Fixture | Identifier | Classification | Currency | Opening amount |
|---|---|---|---|---:|
| Bank | `bacc_0011` / ledger `1120` | active bank | INR | ₹20,000 debit |
| Cash | `bacc_0012` / ledger `1131` | active cash | INR | ₹10,000 debit |
| Opening journal | `ob_0012` / set `obs_0001` | posted, immutable | INR | ₹30,000 debit / ₹30,000 credit |

The balancing credit was posted to canonical opening-balance equity account `3300` through the supported opening-balance operation.

## PostgreSQL verification

Read-only verification confirmed:

- Both bank-account rows belong to `biz_0014` and `usr_0014`.
- Both are active and INR-denominated.
- The opening journal is posted and balanced.
- Journal lines are linked to the two funding ledgers and account `3300`.
- No Expense or reversal rows were created.
- No duplicate opening set was created.
- No cross-business linkage was observed.

## Browser eligibility result

An authenticated Chromium session was established against the same isolated application/database.

- Expense form loaded under `biz_0014`.
- The backend bank-account endpoint returned `bacc_0011` and `bacc_0012`.
- The ledger-account endpoint failed with:
  `duplicate key value violates unique constraint "eazinvoice_ledger_accounts_scope_code_idx"`.
- Because the form loads ledger and funding authorities together, the failure caused both option lists to be cleared and the submit control to remain disabled.
- Clearing-account exclusion could not be fully exercised through the UI because the authority load failed first.

This is an application/account-authority integration blocker, not a reason to bypass the selector or insert another ledger row manually.

## Regression and integrity checks

- `node --check apps/api/src/store.js`: passed.
- `node --check apps/api/src/server.js`: passed.
- `git diff --check`: passed; only existing line-ending warnings were reported.
- The controlled provisioning and browser checks completed without creating an Expense or reversal.
- Full regression suites were not rerun because this phase made no source changes and the browser gate is blocked at the authority-read boundary.

## Required correction boundary

The next correction should investigate why the authenticated PostgreSQL ledger-account read attempts to create or duplicate an account under `eazinvoice_ledger_accounts_scope_code_idx`. It must preserve the existing canonical chart and must not delete or rewrite the newly posted opening journal.

After that authority-read correction is independently accepted, rerun the browser eligibility check before Phase 3E.12I. The retained fixture identifiers above should be reused.

## Final verdict

**BLOCKED — ACCOUNT ELIGIBILITY DEPENDENCY**
