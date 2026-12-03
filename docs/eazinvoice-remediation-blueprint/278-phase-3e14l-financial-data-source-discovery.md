# Report 278 — Phase 3E.14L Financial Data Source Discovery

**Package:** ACCT-EXPENSE-01  
**Mode:** Strictly read-only investigation  
**Date:** 2026-10-14  
**Database writes:** 0

## 1. Repository baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- `origin/main`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging index: empty
- Existing working-tree changes preserved.

No source, configuration, service, fixture or database changes were made.

## 2. E2E startup configuration

The repository’s live Playwright configuration uses:

- `playwright.live.config.js`
- `node scripts/e2e-server.mjs`
- Base URL `http://localhost:3101`

`scripts/e2e-server.mjs` explicitly sets:

- `EAZINVOICE_STORAGE=json`
- `EAZINVOICE_CORE_TABLE_SYNC=false`
- `EAZINVOICE_POSTGRES_DUAL_WRITE=false`
- `EAZINVOICE_REPORTS_SOURCE=runtime`
- `EAZINVOICE_ENTITLEMENTS_SOURCE=runtime`
- A per-run temporary `EAZINVOICE_DATA_DIR` under `.tmp`
- An empty `DATABASE_URL`

It creates a temporary JSON state directory and removes it on shutdown. Therefore, this browser suite is not a PostgreSQL persistence test.

The previously used port `3102` process was not running during this investigation, so its historical effective environment could not be captured without a prohibited restart.

## 3. State adapter selection

Source inspection establishes these paths:

- `createServer()` uses the default local JSON persistence adapter unless an adapter is explicitly supplied.
- `createServerAsync()` installs the PostgreSQL persistence adapter only when PostgreSQL storage is selected and connection/schema validation succeeds.
- `store.js` reads API financial lists from the in-process store state.
- `persistence.js` persists JSON state to `EAZINVOICE_DATA_DIR`/`DATA_DIR`, defaulting to the repository `data` directory when no override is present.
- PostgreSQL dual-write is separately controlled and was disabled by the E2E server.

Thus, API HTTP responses alone do not prove PostgreSQL persistence.

## 4. Existing JSON and temporary-file findings

The repository JSON file `data/eazinvoice-data.json` exists and was inspected read-only. It contains `usr_0020` and `biz_0020`, but contains no records for:

- `exp_0012`
- `bacc_0013`
- `bacc_0014`
- `acct_0153`
- `acct_0154`
- Expense categories, Expenses, journals, ledger accounts or financial events for the Alpha financial baseline.

Existing `.tmp` directories and project-local JSON artifacts were searched for the known identifiers. No recoverable JSON file containing `exp_0012`, `bacc_0013` or `bacc_0014` was found. The per-run E2E directories documented by `scripts/e2e-server.mjs` are temporary and may already have been cleaned.

Therefore:

- JSON/E2E storage mode: **confirmed as the browser suite’s configured mode**.
- Exact historical JSON file containing the Alpha financial records: **not recovered**.
- `exp_0012` current source location: **unknown**.

## 5. PostgreSQL target findings

The authorized local test connection from `.env.test.local` was inspected read-only:

- Database: `eazinvoice_test`
- PostgreSQL: 17.11
- Relevant schema tables: present
- `eazinvoice_records`: 0 rows
- `eazinvoice_bank_accounts`: 0 rows
- `eazinvoice_journal_entries`: 0 rows

No Alpha Expense, bank, cash, ledger or journal fixtures were found. No other database, production endpoint or unknown PostgreSQL target was enumerated.

## 6. Known-record provenance

| Record | Evidence | Confidence |
|---|---|---|
| `usr_0020` | Present in repository JSON and prior API/session evidence | Confirmed in JSON; API persistence unknown |
| `biz_0020` | Present in repository JSON and prior API/session evidence | Confirmed in JSON; API persistence unknown |
| `exp_0012` | Returned by the prior API process; absent from direct PostgreSQL and current repository JSON | API-visible only; durable source unknown |
| `bacc_0013` | Returned by the prior API process; absent from direct PostgreSQL and current repository JSON | API-visible only; durable source unknown |
| `bacc_0014` | Returned by the prior API process; absent from direct PostgreSQL and current repository JSON | API-visible only; durable source unknown |
| `acct_0153` / `acct_0154` | Referenced by prior API responses; absent from direct PostgreSQL | API-visible only; durable source unknown |

## 7. Reconciliation with prior reports

Reports 263–275 established browser and source behavior, but the live browser configuration and the PostgreSQL runtime verification were not the same environment. Report 276 correctly stopped before financial writes when direct PostgreSQL was empty while the API exposed Alpha records. Report 277 correctly classified the authoritative source as unresolved.

The earlier isolated PostgreSQL conclusions remain valid only for the specific PostgreSQL runs that directly exercised `eazinvoice_test`; they do not prove that the later browser API state was backed by that same database. The browser acceptance claims requiring PostgreSQL persistence must be revalidated after an explicitly PostgreSQL-backed API is started and its identity is captured.

## 8. Durability assessment

PostgreSQL durability of the prior browser-visible Alpha financial state is **not verified**. The historical temporary API state may have been JSON-backed and may have disappeared with its server/data directory, but the exact prior data directory was not recovered. No claim of data loss is made.

## 9. Minimal recovery path

1. Prepare a separately authorized PostgreSQL-backed local API run using the explicit `eazinvoice_test` connection.
2. Capture sanitized startup identity and storage-mode evidence before browser access.
3. Verify that API reads and direct SQL return the same Alpha/Beta baseline.
4. If the baseline is absent, request separate authorization for fresh synthetic PostgreSQL fixture provisioning; do not copy JSON records or rerun migrations implicitly.
5. Only after reconciliation, request a fresh bounded authorization for the three Expense browser operations.

No option above was executed in this phase.

## 10. Integrity check

- Database writes: `0`
- Financial writes: `0`
- Fixture creation: `0`
- Service restart: `0`
- Source changes: none
- Configuration changes: none
- Cleanup/migration/import: none
- Staging/commit/push/deployment: none

## Final verdict

**MULTIPLE STATE SOURCES IDENTIFIED — RECONCILIATION REQUIRED**
