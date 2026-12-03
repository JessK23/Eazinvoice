# Phase 3E.16T — Browser Authentication Correction and Database Preflight

## Verdict

**BROWSER CORRECTION COMPLETE — DATABASE PREFLIGHT REQUIRED BEFORE FINANCIAL RETRY**

## Browser correction

`tests/web/expense-postgres-acceptance.spec.js` now:

1. Bootstraps the guarded session.
2. Opens a same-origin authentication page.
3. Stores the token in local storage, session storage, and the application cookie.
4. Verifies `/me` returns HTTP 200 for `usr_0020`.
5. Navigates to `dashboard.html#expense-create`.
6. Waits for the Expense form before any financial submission.

The Expense amounts, identities, write ceilings, reversal and rejection assertions were unchanged.

## Focused verification

- Playwright spec syntax check: passed.
- E2E fixture tests: **8 passed, 0 failed**.
- Live browser execution: not run.
- PostgreSQL connection: not attempted from restricted Codex.

## Safety status

- No financial writes.
- No fixture changes.
- No database changes.
- No acceptance retry.
- No Git staging, commit, push, or deployment.

## Required next action

Run the read-only Windows PowerShell baseline commands supplied with this report. Compare the current database identity, state version/counts, ledgers, journals, historical Expense/reversal records, and bank/cash balances with Report 317. Financial acceptance remains **NO-GO** until that baseline matches.
