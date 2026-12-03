# Phase 3E.14U — Setup Transaction Integration

## Scope

This package integrates the existing PostgreSQL-backed fixture setup operations with the test-only shared rollback transaction introduced in Phase 3E.14T.

No fixture setup, write-footprint measurement, migration, production access, staging, commit, push, or deployment was performed.

## Implemented correction

`createTransactionScopedPostgresPersistenceAdapter` now provides the persistence surface required by the existing store setup operations:

- `load`, `reload`, `state`, and `version` expose the transaction-local authoritative state.
- `mutateState` executes the mutation and its PostgreSQL state write through the supplied shared client.
- `save` also executes through the supplied shared client, covering setup operations such as bank-account creation that call `persistenceAdapter.save()` directly.
- Both save paths are serialized through a test-only write queue so direct saves cannot race with mutation saves on one PostgreSQL client.
- `flush` allows the harness to wait for all unawaited direct-save operations before the rollback boundary closes.

`withSharedPostgresSetupTransaction` now calls `flush()` after the setup callback and before control returns to the rollback-only harness. The harness therefore remains the sole owner of `BEGIN`, advisory locking, and `ROLLBACK`.

Production persistence adapters and normal production callers were not changed to use the shared test transaction.

## Setup operations covered by the integration test

The injected persistence-context test exercised the existing setup sequence without a PostgreSQL connection:

1. E2E owner and second-user/business fixture creation.
2. Bank and cash account creation, including direct `save()` calls.
3. Business expense-category creation with an explicit ledger mapping.
4. Balanced opening-balance creation.

The test confirmed that all operations can use one injected persistence context and that persistence writes are observed through the adapter contract.

## Verification

- Shared transaction / write-footprint tests: **7 passed, 0 failed**.
- Expense accounting and category/reporting regressions: **15 passed, 0 failed**.
- JavaScript syntax checks: passed for `postgres-persistence-adapter.js`, `postgres-state.js`, `postgres-test-transaction.js`, and `postgres-write-footprint.js`.
- `git diff --check`: no whitespace errors. Git reported existing line-ending normalization warnings only.

## Safety and limits

- PostgreSQL fixture setup: **not executed**.
- Rollback-only physical write-footprint measurement: **not executed**; it remains a separate authorization step.
- Financial records: unchanged by this phase.
- Database migrations or DDL: none.
- Source changes are limited to the shared transaction integration and its tests.
- The repository contains substantial pre-existing modified and untracked work; it was preserved and not staged or cleaned.

## Verdict

**SETUP OPERATIONS INTEGRATED WITH SHARED TRANSACTION — READY FOR ROLLBACK-ONLY MEASUREMENT**

The source-level transaction integration is complete and focused tests pass. This verdict does not claim that a live PostgreSQL setup or physical write footprint has been measured. A fresh, explicit authorization is required for the next rollback-only measurement.
