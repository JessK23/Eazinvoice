# Phase 3E.13O — Test Fixture Persistence and Database Isolation Diagnostic

## Final verdict

**FIXTURE PERSISTENCE CAUSE UNRESOLVED — GUARDED RECOVERY PLAN READY**

## Baseline

- Branch: `main`
- `HEAD`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- `origin/main`: same SHA
- Staging index: empty
- No source, configuration, database, staging, commit, push, or deployment changes were made.

## Database identity history

The available reports consistently identify the authorized target as the local PostgreSQL server at `::1:5432`, database `eazinvoice_test`, reached through `.env.test.local`. Report 253 independently verified the current runtime role as `eazinvoice_test_runtime`. The normal `eazinvoice` database and `DATABASE_URL` were not used for this diagnostic.

The current identity is therefore verified, but historical evidence is insufficient to prove that every earlier fixture phase used the same physical database state. A database name and host/port do not establish historical persistence of rows.

## Fixture lifecycle findings

The E2E session endpoint delegates to `store.createE2eFixture()`. In PostgreSQL mode, that method uses the authoritative `persistenceAdapter.mutateState()` path, creates the complete fixture in one transaction-store mutation, and applies the committed authoritative state only after the mutation result. The local fixture tests confirm:

- all fixture records are created in one authoritative mutation;
- replay is idempotent;
- partial provisioning is rejected without persisted identities;
- incomplete existing fixtures fail closed.

The available code and reports do not show a repository test hook that truncates or drops `eazinvoice_test`, nor do they identify an automatic teardown that deletes retained fixtures. The current database is now empty for the previously reported synthetic businesses, but no PostgreSQL backup, server log, reset command, or historical process trace is available to distinguish database recreation/reset from a prior transient or different state.

## Read-only current state

The explicit `.env.test.local` connection was verified in the preceding acceptance phase as `eazinvoice_test` on local PostgreSQL. Its current read-only snapshot contained no rows for `biz_0018`, `biz_0019`, or `biz_9999` in the business, ledger-account, authority-migration, ledger-transaction, ledger-entry, journal-entry, or journal-line tables.

No conclusion is made that the earlier `biz_9999` records were deleted by this diagnostic. No cleanup or compensating write was attempted.

## Root-cause classification

The evidence supports **fixture-state loss or replacement**, but does not establish whether the cause was:

1. an external database reset or recreation;
2. a process using a different historical connection/state;
3. a transient test database lifecycle; or
4. another environment operation outside the repository.

The cause is therefore intentionally classified as unresolved rather than guessed.

## Persistence contract

The next controlled acceptance run should require:

- one explicitly loaded `.env.test.local` connection for API, browser, and verification;
- a read-only identity check before provisioning and after server restart;
- one long-lived test server for provisioning and acceptance;
- idempotent fixture identities and a recorded before/after manifest;
- no database reset, teardown, migration rerun, or implicit cleanup;
- explicit retention of the fixtures until acceptance and cleanup authorization;
- a reconnect/reload check proving the rows survive process restart;
- separate authorization for any fixture provisioning or later cleanup.

## Minimal guarded recovery plan

No recovery writes were executed. A future separately authorized recovery would:

1. verify `eazinvoice_test`, server identity, role, schema, and empty/expected state;
2. launch both API and browser against the same `.env.test.local` configuration;
3. invoke the existing guarded E2E fixture procedure once, using deterministic synthetic identities;
4. verify the complete fixture manifest read-only before any accounting endpoint is called;
5. restart/reconnect the application and verify the same identities remain;
6. run independent authorization acceptance and only then the Expense workflow;
7. retain all fixtures until an explicit cleanup decision.

Proposed writes, requiring separate authorization: the existing E2E fixture contract's synthetic users, businesses, subscriptions, and accepted membership only. No historical `biz_0014` mapping reconstruction, `biz_9999` cleanup, direct ledger insertion, migration rerun, or production write is included.

Proposed configuration changes: none to repository or production configuration. The launch procedure must explicitly load `.env.test.local`; it must not mutate the normal `.env` or `DATABASE_URL`.

## Verification

- E2E fixture regression tests: **4 passed, 0 failed**.
- Baseline checks: branch and remote aligned; staging index empty.
- `git diff --check`: passed, with existing line-ending warnings only.
- Database writes: none.

## Final verdict

**FIXTURE PERSISTENCE CAUSE UNRESOLVED — GUARDED RECOVERY PLAN READY**
