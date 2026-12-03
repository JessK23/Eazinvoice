# Report 277 — Phase 3E.14K API and PostgreSQL Financial State Reconciliation

**Package:** ACCT-EXPENSE-01  
**Mode:** Strictly read-only diagnostic  
**Date:** 2026-10-14  
**Database writes:** 0

## 1. Repository baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- `origin/main`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging index: empty
- Existing working-tree changes preserved.

No source, configuration, database, service or fixture changes were made.

## 2. API process identity

At the time of this diagnostic, no process was listening on the previously used local API port `3102`, and the API process could not be inspected for its effective environment or startup command without restarting it. Restarting was prohibited by this phase.

The prior read-only comparison captured the following API responses before the process ended:

- `GET /expenses?workspaceOwnerUserId=usr_0020&businessId=biz_0020` returned `exp_0009` through `exp_0012`.
- `GET /bank/accounts?workspaceOwnerUserId=usr_0020&businessId=biz_0020` returned `bacc_0013` and `bacc_0014`.

These responses are evidence of the state exposed by that API process, but HTTP success alone does not establish PostgreSQL durability.

## 3. Direct PostgreSQL identity

Using the same `.env.test.local` connection used in Report 276:

- `current_database()`: `eazinvoice_test`
- PostgreSQL: `17.11` on Windows
- Relevant public tables were present.
- Relevant row counts:
  - `eazinvoice_records`: `0`
  - `eazinvoice_bank_accounts`: `0`
  - `eazinvoice_journal_entries`: `0`

The direct connection did not expose the expected Alpha state.

## 4. Source and adapter trace

The following source paths were inspected:

- `apps/api/src/server.js`
- `apps/api/src/store.js`
- `apps/api/src/persistence.js`
- `apps/api/src/postgres-persistence-adapter.js`
- `scripts/e2e-server.mjs`

The relevant behavior is:

1. `createServer()` creates a store using the default persistence adapter, which is local JSON through `loadPersistedState()` / `savePersistedState()` unless an adapter is explicitly supplied.
2. `createServerAsync()` installs the PostgreSQL persistence adapter only when `wantsPostgresStorage()` is true and the PostgreSQL connection/schema checks succeed.
3. `scripts/e2e-server.mjs` explicitly sets `EAZINVOICE_STORAGE=json`, disables PostgreSQL dual-write and core-table sync, and assigns a temporary `EAZINVOICE_DATA_DIR`.
4. Expense listing, bank-account listing and balance calculations read the store state held by the API process. They do not, by themselves, prove that the corresponding records are in PostgreSQL.

This architecture permits an API process to expose JSON-backed or in-memory-loaded state while a separate direct PostgreSQL connection remains empty.

## 5. Connection and state comparison

| Item | Running API evidence | Direct SQL evidence |
|---|---|---|
| Alpha business | `biz_0020` exposed | No matching financial rows |
| Existing Expense | `exp_0012` exposed | No Expense row in relevant core tables |
| Bank account | `bacc_0013` exposed | `eazinvoice_bank_accounts` empty |
| Cash account | `bacc_0014` exposed | `eazinvoice_bank_accounts` empty |
| Journals | Existing API state exposed | `eazinvoice_journal_entries` empty |
| Database identity | Not capturable after process exit | `eazinvoice_test`, PostgreSQL 17.11 |
| Schema/search path | Not capturable from exited API | Public schema tables visible |

The API host, port, database, schema and search path cannot be proven from the exited process. Therefore, a same-instance/same-database claim is not supported.

## 6. Known Alpha record location

The known Alpha records were available through the prior API response but could not be located in the direct `eazinvoice_test` PostgreSQL tables. The repository data file was also inspected; it is an older JSON state and does not provide a verified durable copy of the Phase 3E Alpha financial baseline.

The most supported explanation is that the API state came from a JSON-backed or process-held runtime state created by an earlier local test server, rather than from the direct PostgreSQL authority. Because the API process is no longer running, the exact temporary data path cannot be proven retrospectively.

## 7. Financial durability assessment

**Not verified.** The expected Alpha bank balance, cash balance, `exp_0012`, journal set and Beta comparison cannot be reconciled between the API state and the direct PostgreSQL database. No restart was performed, so process-restart durability was not tested.

## 8. Root cause

The evidence identifies a storage-authority mismatch: the API/browser state and the direct PostgreSQL connection are not demonstrably the same authoritative state. The source architecture shows that JSON-backed store state is possible and that the E2E server explicitly uses JSON with a temporary data directory. The exact effective environment of the prior API process is unavailable because it has exited.

This is not evidence that financial records were deleted. It is evidence that their authoritative persistence location is unresolved.

## 9. Minimal resolution plan

Before any further financial browser test:

1. Start one explicitly configured local API process through the PostgreSQL startup path, with `eazinvoice_test` verified before serving requests.
2. Obtain a read-only API/database identity diagnostic from that live process, or capture sanitized startup identity evidence without adding an endpoint.
3. Confirm that the API reads the same Alpha/Beta baseline from PostgreSQL, or explicitly provision a new authorized baseline in PostgreSQL under a separate authorization.
4. Re-run the financial acceptance only after the API state and direct SQL state reconcile.

No data copy, migration, fixture recreation, cleanup or configuration edit was authorized or performed in this phase.

## 10. Integrity check

- Financial writes: `0`
- Expense submissions: `0`
- Expense reversals: `0`
- Fixture writes: `0`
- Session provisioning: `0`
- Source changes: none
- Configuration changes: none
- API restart: none
- Cleanup/migration: none
- Staging/commit/push/deployment: none

## Final verdict

**BLOCKED — AUTHORITATIVE FINANCIAL STATE UNKNOWN**
