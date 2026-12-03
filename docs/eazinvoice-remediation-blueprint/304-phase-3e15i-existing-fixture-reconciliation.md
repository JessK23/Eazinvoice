# Phase 3E.15I — Existing PostgreSQL Fixture Reconciliation

**Package:** ACCT-EXPENSE-01  
**Mode:** Strictly read-only  
**Date:** 2026-10-14

## Verified connection

The explicit `.env.test.local` connection was used without changing application configuration:

- database: `eazinvoice_test`;
- role: `eazinvoice_test_runtime`;
- host: local PostgreSQL (`::1`), port `5432`;
- server: PostgreSQL 17.11;
- authoritative state version: `60`.

No write transaction was started. The inspection used the guarded read context required for the RLS-protected state.

## Alpha/Beta identity mapping

Both target identities and businesses exist and are compatible:

- Alpha owner `usr_0020` → `biz_0020`;
- Beta owner `usr_0021` → `biz_0021`;
- Beta membership `team_0005` is scoped to `biz_0021`, with Alpha as the accepted accountant;
- subscriptions `sub_0009` and `sub_0010` are active and business-linked;
- both users are active, email-verified, mobile-verified company users with the expected E2E role.

No ownership conflict or duplicate target identity was found.

## Alpha accounting reconciliation

All expected target records exist with the correct business ownership:

| Fixture | Result |
|---|---|
| Bank `bacc_0013` → ledger `acct_0153`, code `1120` | Exists and compatible |
| Cash `bacc_0014` → ledger `acct_0154`, code `1131` | Exists and compatible |
| Expense category `expcat_0001` | Exists; linked to `usr_0020:biz_0020:5100` |
| Provider-fee category `expcat_0002` | Exists; linked to `usr_0020:biz_0020:5300` |
| Operating Expense ledger `usr_0020:biz_0020:5100` | Exists and business-scoped |
| Provider Fee Expense ledger `usr_0020:biz_0020:5300` | Exists and business-scoped |
| Opening period `aper_biz_0020_2026_10` | Exists and open |
| Opening set `obs_0002` / journal `ob_0013` | Exists, posted and balanced |

The opening journal is ₹30,000 balanced: ₹20,000 bank debit, ₹10,000 cash debit, and ₹30,000 opening-equity credit.

## Balances and history

The source-defined balance calculation reports:

- bank current balance: **₹17,850**;
- cash current balance: **₹500**.

The relevant Alpha history contains four Expenses and one reversal:

- `exp_0009`: ₹1,250 bank-funded, recorded;
- `exp_0010`: ₹700 cash-funded, reversed by `exprev_0004`;
- `exp_0011`: ₹900 bank-funded, recorded;
- `exp_0012`: ₹9,500 cash-funded, recorded.

`exp_0012` is preserved as existing financial history. It is not overwritten or treated as a new fixture. Its posting explains the current ₹500 cash balance after the ₹700 cash Expense and its reversal.

The future ₹501 insufficient-cash scenario is therefore evaluated against the actual current ₹500 balance and must be a zero-write rejection. No new opening balance is required.

## Beta isolation

Beta `biz_0021` exists under owner `usr_0021`. The inspected membership is scoped to Beta, and the Alpha accounting records identified above are business-owned by `biz_0020`. No access-right or accounting mutation was attempted.

## Manifest reconciliation

The prior 39-record manifest no longer describes this database. The target fixture components are already present:

- compatible required records: **all required Alpha/Beta identity and accounting components**;
- genuinely missing required fixture records: **0**;
- conflicting target records: **0**;
- records owned by another business in the target set: **0**;
- unrelated existing records: present elsewhere in the test database and preserved.

The database contains broader existing state—21 users/businesses, 200 physical ledger rows, 14 bank accounts, 18 journals, 12 Expenses, and other records—but that is baseline context, not permission to modify or delete anything.

## Acceptance readiness

The existing database can support the remaining acceptance without fixture creation:

1. bank-funded INR 250 Expense using the existing Alpha bank account and category;
2. controlled reversal using the existing accepted reversal contract;
3. zero-write rejection of an INR 501 cash Expense against the verified ₹500 current balance;
4. tenant-isolation checks using Beta;
5. journal and reporting verification against the existing history.

The tests remain separately authorized operations. This reconciliation does not authorize posting, reversal, balance adjustment, cleanup, commit, push, or deployment.

## Safety result

- database writes: **0**;
- Phase 3E.15D attempts: **0/1**;
- source/configuration changes: none;
- migrations/RLS/grants: none;
- staging/commit/push/deployment: none.

## Verdict

**EXISTING FIXTURES COMPATIBLE — EXPENSE ACCEPTANCE READY**

The next acceptance run must use the existing records and current ₹17,850/₹500 balances. It must not recreate the 37-record manifest or alter `exp_0012`.
