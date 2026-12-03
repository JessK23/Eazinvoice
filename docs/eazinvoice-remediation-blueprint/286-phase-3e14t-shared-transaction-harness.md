# Report 286 — Phase 3E.14T Shared PostgreSQL Transaction Harness

Date: 2026-10-14  
Package: ACCT-EXPENSE-01  
Mode: narrowly scoped source implementation and testing

## Final verdict

**BLOCKED — EXISTING OPERATION CANNOT JOIN SHARED TRANSACTION**

A safe rollback-only transaction primitive is implemented and tested, but the current public setup operations do not accept an externally supplied transaction context. The real 38-effect measurement therefore remains unauthorized and unexecuted.

## Baseline and scope

- Branch: `main`
- Expected committed baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Existing worktree changes preserved
- Staging: empty
- No PostgreSQL connection to `eazinvoice_test`
- No fixture setup, financial write, migration, API startup, commit, push, or deployment

## Files changed

- `apps/api/src/postgres-write-footprint.js`
- `tests/postgres-write-footprint.test.js`
- This untracked report

## Shared transaction design

`withRollbackOnlyPostgresTransaction()` is a test-only primitive that:

1. requires explicit enablement;
2. requires a database name ending in `_test` and rejects production;
3. obtains one caller-supplied connection;
4. issues `BEGIN` and the existing advisory transaction lock;
5. passes a guarded, footprint-instrumented client to the callback;
6. rejects callback `BEGIN`, `COMMIT`, and `ROLLBACK` attempts;
7. always issues the owner’s `ROLLBACK` in `finally`;
8. releases the connection after rollback.

There is no public commit method. The helper accepts a test-only connection provider so unit tests do not connect to the user’s database.

## Footprint integration

The existing collector now records:

- table name;
- operation type;
- row count;
- insert/update/delete totals;
- total row effects and statement count.

The client proxy observes the actual delegated query result and does not retain parameters or credentials. Read and transaction-control statements are ignored by the collector. The rollback-only proxy separately rejects transaction-control statements issued by the callback.

## Safety and tests

Focused harness/collector tests: **5 passed, 0 failed**.

Covered:

- table-level insert/update/delete counting;
- read and transaction-control filtering;
- delegated result preservation;
- explicit rollback and connection release;
- callback commit rejection;
- disabled-by-default behavior;
- production and non-test target rejection.

Relevant Expense regressions: **15 passed, 0 failed**.

`node --check` passed for the new module. `git diff --check` reported no errors; existing unrelated CRLF normalization warnings remain in the dirty worktree.

## Existing operation compatibility finding

The current `createE2eFixture()` path calls `withAuthoritativeStateMutation()` internally. The subsequent business/accounting operations likewise use their own persistence mutations. None of the public operations accepts the harness client or an externally owned transaction context.

Consequently, the following cannot safely be executed as one rollback-only measurement yet:

- E2E identity fixture;
- canonical account initialization;
- bank/cash account creation;
- category creation;
- period/opening-balance creation.

Calling them sequentially would create independent transaction boundaries and violate the one-attempt authorization. Pool affinity would not establish transaction sharing and is not used.

## Future measurement procedure

After a separately authorized transaction-context integration, the measurement should:

1. verify local `eazinvoice_test` identity and pre-write snapshot;
2. create one rollback-only transaction owner;
3. pass its client/context through every setup operation;
4. capture table-level DML effects;
5. reject any nested transaction, unlisted operation, external side effect, or target mismatch;
6. roll back and release the owner connection;
7. reconnect read-only and compare counts/digests;
8. report actual effects separately from the later setup authorization ceiling.

## Remaining limitations

- No real fixture measurement occurred.
- The helper does not retrofit transaction context into existing API methods.
- PostgreSQL sequences and external side effects require separate handling.
- A later integration must preserve advisory locks, RLS context, accounting validation, and tenant isolation.

## Final output

PHASE: 3E.14T  
SHARED TRANSACTION OWNER: implemented as test-only primitive; existing setup operations cannot yet join  
INDEPENDENT COMMIT PREVENTION: PASS  
WRITE-FOOTPRINT INTEGRATION: PASS for harness-supplied clients  
LOCAL SAFETY GUARDS: PASS  
FOCUSED TESTS: 5 passed  
REGRESSION TESTS: 15 Expense regressions passed  
REAL FIXTURE MEASUREMENT: NOT EXECUTED  
PERSISTENT DATABASE WRITES: 0  
SOURCE CHANGES: UNCOMMITTED  
STAGING: EMPTY  
COMMIT: NOT PERFORMED  
PUSH: NOT PERFORMED  
DEPLOYMENT: NOT PERFORMED  
REPORT: `286-phase-3e14t-shared-transaction-harness.md`  
FINAL VERDICT: **BLOCKED — EXISTING OPERATION CANNOT JOIN SHARED TRANSACTION**
