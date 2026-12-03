# Phase 3E.13X — PostgreSQL Ledger Identity Resolution Correction

## Final verdict

**POSTGRESQL LEDGER IDENTITY RESOLUTION CORRECTED — READY FOR TARGETED LIVE EXPENSE ACCEPTANCE**

## Baseline and safety

- Branch: `main`
- HEAD and `origin/main`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Database: `eazinvoice_test`, PostgreSQL 17.11, local `::1:5432`
- Alpha: `biz_0020`
- Isolation control: `biz_0021`
- Staging: empty before this phase
- No migration, ledger initialization, category write, financial write, cleanup, commit, push, or deployment was performed.

## Existing persisted ledger identities

The initialized Alpha ledger was read without modification. It contains 23 business-owned accounts. The exact persisted identities are:

| Account code | Persisted ledger ID |
|---|---|
| `5100` | `usr_0020:biz_0020:5100` |
| `5300` | `usr_0020:biz_0020:5300` |

Beta has zero ledger accounts and its digest remained unchanged.

## Root cause

The accounting account-listing path read the PostgreSQL ledger projection directly and exposed the canonical persisted IDs. The PostgreSQL transaction-store loader, however, returned the stale `ledgerAccounts` collection from the state document. For `biz_0020` that collection was empty, so category validation could not resolve the exact IDs returned by account listing and failed with `Ledger account is missing or ambiguous.`

This was a storage-authority hydration defect, not a customer/vendor issue, account-code ambiguity, or missing ledger row.

## Source correction

`apps/api/src/postgres-state.js` now hydrates `state.ledgerAccounts` from `eazinvoice_ledger_accounts` whenever authoritative PostgreSQL state is loaded, including state-document loads and authoritative mutation loads. The hydrated records preserve:

- exact persisted ledger IDs;
- `business_id` as the ownership boundary;
- owner, account type, normal balance, role and status;
- existing account metadata.

The correction does not create, update, delete or remap ledger rows. It does not add an account-code fallback or bypass business authorization. The existing server-side authoritative load already uses the RLS-bypass path for complete state hydration; request authorization and business ownership checks remain in the application paths.

## Verification

- Syntax: passed (`node --check apps/api/src/postgres-state.js`).
- `git diff --check`: passed.
- Focused accounting, Expense, RLS, ownership, bank-identity and fixture regressions: **32 passed, 0 failed**.
- Live read-only verification against `eazinvoice_test`: passed.
- Disposable category probes resolved `5100` and `5300` to their exact persisted IDs without writing to PostgreSQL.
- Alpha ledger digest: unchanged.
- Beta ledger count: `0`; Beta digest unchanged.

## Posting-path consistency

The corrected loader supplies the same persisted identities to category creation, category editing, Expense posting, reversal resolution and reporting state consumers. Category ledger validation continues to require the exact business-owned ID, valid expense classification, active status and matching category mapping.

## Remaining acceptance

Phase 3E.13W must be resumed with a new, explicitly authorized delta manifest. The previous 72-write authorization must not be reused automatically because Alpha initialization already occurred. No live category or Expense write was claimed in this phase.

## Final output

| Item | Result |
|---|---|
| Account `5100` | `usr_0020:biz_0020:5100` |
| Account `5300` | `usr_0020:biz_0020:5300` |
| Category ledger resolution | PASS in disposable state |
| Expense posting consistency | Source path aligned; live posting not executed |
| RLS/tenant isolation | Preserved; Beta unchanged |
| Database changes | None |
| Commit/push | Not performed |
| Deployment | Not performed |
| Report | `263-phase-3e13x-postgresql-ledger-identity-resolution-correction.md` |

