# Report 222 — Phase 3E.12K Accounting Business Scope Correction

## Final verdict

**SCOPE CORRECTION IMPLEMENTED — READY FOR INDEPENDENT ACCEPTANCE**

The PostgreSQL ledger-account scope correction is implemented and verified against the retained isolated fixtures. The Expense form now loads eligible Expense and bank/cash authorities without changing the ledger index, account identities, opening journal, or Expense accounting logic.

## Baseline and change manifest

- Branch: `main`
- `HEAD == origin/main`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging: empty.
- Commit/push/deployment: not performed.
- Pre-existing uncommitted correction preserved:
  - `apps/api/src/server.js`
  - `apps/api/src/store.js`
- Unrelated `android/app/build.gradle` modification preserved.
- New Phase 3E.12K files:
  - `apps/api/src/index.js`
  - `tests/accounting-scope-delegation.test.js`
  - this report.

## Root cause confirmation

The authorized workspace resolved `businessId = biz_0014`, but `getLedgerAccounts()` delegated to the PostgreSQL adapter without translating that value to its `companyId` contract. The adapter consequently materialized default legacy account `1120` in the owner/NULL scope, colliding with retained bank ledger `acct_0151` under the correct unique index.

## Exact correction

`apps/api/src/index.js` now forwards:

```js
companyId: workspace.businessId || null
```

after `resolveRecordsWorkspaceAccess()` has validated the requesting user and business. A caller cannot override this with an arbitrary `companyId`; the authorized workspace determines the adapter scope.

No index, account code, ownership, opening journal, or financial calculation was changed.

## Legacy compatibility and financial fixtures

Retained fixtures remain unchanged:

- `bacc_0011` → ledger `1120`, bank, ₹20,000.
- `bacc_0012` → ledger `1131`, cash, ₹10,000.
- `ob_0012` / `obs_0001` → posted opening journal, ₹30,000 debit and ₹30,000 credit.

The business-scoped PostgreSQL read now succeeds without migrating, cloning, reassigning, or deleting the NULL-company legacy ledger rows.

## PostgreSQL validation

Against isolated `eazinvoice_test`:

- First `/accounting/accounts` read: HTTP 200, 23 accounts.
- Repeated `/accounting/accounts` read: HTTP 200, 23 accounts.
- Ledger-account count changed from 22 to 45 on the first read because the existing adapter intentionally materialized missing default accounts once; the second read made no further change.
- Duplicate owner/company/code rows after both reads: 0.
- Bank-account read: HTTP 200, 2 accounts.
- Existing opening journal remained intact and balanced.

The read-side materialization is now correctly business-scoped and idempotent. It remains an operational characteristic to monitor, but it did not duplicate the retained legacy accounts or alter their identities.

## Browser eligibility smoke

Authenticated Chromium against the same local PostgreSQL-backed application showed:

- Expense accounts: `5100` Operating Expense and `5300` Payment Provider Fees.
- Funding accounts: retained E2E bank and cash accounts.
- Submit control: enabled.
- Clearing account `1110`: not visible as a funding option.
- Business context: `biz_0014`.
- No Expense or reversal was submitted.

## Regression results

Focused suite: **24 passed, 0 failed**.

Coverage included:

- scope delegation;
- E2E fixture idempotency and fail-closed behavior;
- Expense posting, cash sufficiency, idempotency, reversal, reconciliation protection, and tenant authorization;
- Expense Web authority and list behavior.

Additional checks:

- `node --check` for `index.js`, `server.js`, and `store.js`: passed.
- `git diff --check`: passed; only existing line-ending warnings appeared.

## Remaining gates

Phase 3E.12I may now resume the full authenticated Expense browser workflow: creation, insufficient-cash rejection, detail, reversal, and workspace isolation. This phase did not create or reverse an Expense.

Live production deployment remains unauthorized. The accepted E2E fixture correction remains uncommitted pending its own controlled acceptance/commit decision.

## Final verdict

**SCOPE CORRECTION IMPLEMENTED — READY FOR INDEPENDENT ACCEPTANCE**
