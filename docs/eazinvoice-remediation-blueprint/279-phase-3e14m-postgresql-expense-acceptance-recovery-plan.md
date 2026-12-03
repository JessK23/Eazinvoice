# Report 279 — Phase 3E.14M PostgreSQL Expense Acceptance Recovery Plan

Date: 2026-10-14  
Package: ACCT-EXPENSE-01  
Mode: read-only planning and environment verification

## Verdict

**POSTGRESQL RECOVERY PLAN READY — FIXTURE AUTHORIZATION REQUIRED**

This report does not create fixtures, start or restart the API, write to PostgreSQL, modify source/configuration, import JSON data, run migrations, clean data, stage, commit, push, or deploy.

## 1. Current baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- Expected and observed HEAD/origin baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging index: empty
- Existing worktree changes and untracked reports were preserved.
- No financial write was performed in this phase.

The current PostgreSQL acceptance baseline must not be inferred from the earlier JSON browser run. The historical `exp_0012`, `bacc_0013`, `bacc_0014`, `acct_0153`, and `acct_0154` records are not present in the currently verified PostgreSQL database.

## 2. Authoritative test database

The existing test-only environment file is `.env.test.local`. Its sanitized target is:

- database: `eazinvoice_test`
- host: local Windows PostgreSQL server
- PostgreSQL: 17.11
- schema: `public`
- storage mode: `postgres`
- reports source: `postgres`
- core-table sync: configured explicitly by the test environment

The connection was verified read-only. Relevant tables exist, including businesses, ledger accounts, bank accounts, journals, journal lines, records, accounting authority and migration tables. Current counts relevant to the old browser baseline are zero for `eazinvoice_records`, `eazinvoice_bank_accounts`, and `eazinvoice_journal_entries`. No password or complete connection string is recorded here.

The repository JSON file is not a recovery source: it currently has no bank accounts, ledger accounts, journals, financial events, expenses, or expense categories. It must not be copied into PostgreSQL.

## 3. Supported PostgreSQL startup path

`apps/api/src/server.js` uses `startServerAsync()` when `EAZINVOICE_STORAGE=postgres`. That path validates the PostgreSQL connection and schema, loads the authoritative PostgreSQL state through `createPostgresPersistenceAdapter()`, and persists mutations through the authoritative transaction mutation path.

The existing `scripts/e2e-server.mjs` is unsuitable for this acceptance because it deliberately sets:

- `EAZINVOICE_STORAGE=json`
- `EAZINVOICE_CORE_TABLE_SYNC=false`
- `EAZINVOICE_POSTGRES_DUAL_WRITE=false`
- `EAZINVOICE_REPORTS_SOURCE=runtime`
- an ephemeral `EAZINVOICE_DATA_DIR`
- an empty `DATABASE_URL`

Therefore the existing Playwright live server cannot provide PostgreSQL durability evidence.

The later execution must use a dedicated, test-only process environment that explicitly loads the already verified `.env.test.local` values, sets `EAZINVOICE_STORAGE=postgres`, sets the approved test port, and invokes `node apps/api/src/server.js`. The normal application `DATABASE_URL` must not be changed, and the command must not print secrets. No startup was performed in this phase.

## 4. Supported fixture and accounting setup

The supported E2E fixture path is `createE2eFixture()` in `apps/api/src/store.js`. When a PostgreSQL persistence adapter is present, it executes the fixture mutation through `mutateState`; it is not an instruction to use the JSON fixture server. The fixture is idempotent and fail-closed for incomplete existing identities.

The fixture establishes two synthetic users, two businesses, two subscriptions, and one accepted team membership: seven logical fixture records in the previously verified fixture shape. Generated identifiers must come from the application authority; no IDs such as the historical `biz_0020` or `exp_0012` may be assumed.

For the selected Alpha business, the accounting setup must use supported application operations:

1. business/accounting-period initialization and default canonical ledger initialization;
2. creation of one business-owned Expense category linked to the persisted `5100` operating-expense ledger;
3. creation of one bank account with a persisted ledger relationship and an opening balance sufficient for the ₹250 test;
4. creation of one cash account with an exact ₹500 available balance for the ₹501 rejection test;
5. a balanced opening-balance journal through the existing opening-balance authority, not a direct table update.

The exact number of database rows produced by these operations is deliberately not guessed here. Each operation must be measured before and after execution and reconciled to the operation’s documented persistence effects. Generated IDs and ledger identities must be captured from API responses and PostgreSQL read-back.

## 5. Proposed fixture baseline

The following are proposed synthetic values, not existing records and not executed:

- currency: INR
- accounting date: `2026-10-13`
- bank available balance: at least ₹250; the planned baseline is ₹17,850 only if the supported opening-balance workflow accepts it
- cash available balance: exactly ₹500
- Expense category: a generated business-owned category linked to persisted canonical operating-expense account `5100`
- bank/cash accounts: generated IDs with persisted `ledgerAccountId` relationships
- opening journal: balanced, immutable, and attributable to the generated Alpha business

The date must be checked against an open accounting period before any setup write. If the period is absent or closed, stop and obtain a revised date; do not silently change the date.

## 6. Separate write manifests

### A. Fixture and accounting-setup authorization — not yet authorized

This is separate from Report 271’s financial test authorization. It includes only:

- the seven logical E2E identity/authorization fixture records, unless an idempotent replay finds them already present;
- the minimum supported Alpha accounting initialization records;
- one Expense category;
- one bank account and one cash account, including their persisted ledger identities;
- the balanced opening-balance records required to establish the bank and cash balances;
- any mandatory accounting-period records created by the supported initialization operation.

The final count must be obtained from the operation-level manifest before execution. No direct inserts, inferred IDs, blanket migration, or JSON import is permitted.

### B. Final browser financial acceptance — separately authorized later

Only after setup is independently reconciled may the existing Report 271 manifest be used:

- ₹250 bank-funded Expense, using the generated category and bank account;
- reversal using the already approved reason;
- ₹501 cash-funded insufficient-cash attempt, expected to be rejected with zero financial writes;
- journal, balance, report, persistence, and Beta-isolation read-back.

The earlier maximum of 10 logical financial writes does not authorize setup records and must not be reused for them.

## 7. Acceptance execution sequence

1. Verify the target database identity again immediately before setup.
2. Start one dedicated PostgreSQL-mode API process with explicit test-only environment variables.
3. Provision or idempotently replay the guarded E2E identity fixture.
4. Verify fixture persistence after a fresh PostgreSQL reconnect.
5. Initialize Alpha accounting only through supported application operations.
6. Capture before/after counts, IDs, ledger links, accounting period, journal balance, and business ownership.
7. Verify Beta has no Alpha financial visibility and remains unchanged.
8. Independently accept the setup evidence.
9. Request a fresh, bounded authorization for the remaining Report 271 financial actions.
10. Run the browser against the same PostgreSQL-mode process, dismissing the profile popup with “Remind me later” as required by Report 275.

## 8. Stop conditions

Stop without writes if any of the following occurs:

- the process is not demonstrably using `eazinvoice_test`;
- the server falls back to JSON or an ephemeral data directory;
- the current database differs materially from the verified schema;
- the generated fixture is incomplete or non-idempotent;
- the accounting period is closed or missing;
- a ledger relationship is ambiguous or not business-owned;
- the opening-balance operation cannot produce a balanced immutable journal;
- any setup operation requires direct SQL, migration rerun, historical mapping repair, or unapproved cleanup;
- Beta changes or any cross-business side effect are observed.

## 9. Scope exclusions

This plan does not resolve historical Migration 025 mappings, recreate `biz_0014`, copy JSON data, modify RLS, change accounting code, alter production configuration, use a production database, or authorize a Git commit/push/deployment.

## Final output

- PostgreSQL target: verified local `eazinvoice_test`
- Historical financial baseline: not recoverable/present in this database
- JSON Playwright server: unsuitable for PostgreSQL acceptance
- Supported PostgreSQL startup path: identified, not executed
- Fixture plan: identified, exact generated IDs/counts to be captured at execution
- Financial test manifest: preserved from Report 271, separately gated
- Database writes: none
- Source/configuration changes: none
- Commit/push/deployment: none
- Report: `279-phase-3e14m-postgresql-expense-acceptance-recovery-plan.md`
- Final verdict: **POSTGRESQL RECOVERY PLAN READY — FIXTURE AUTHORIZATION REQUIRED**
