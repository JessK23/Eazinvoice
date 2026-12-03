# Phase 3E.14V — PostgreSQL Fixture Footprint Measurement

## Final verdict

**MEASUREMENT STOPPED — ROLLBACK VERIFIED**

The one authorized measurement attempt reached the shared PostgreSQL transaction, but the first authoritative state persistence write was rejected by PostgreSQL RLS. The run stopped without retrying. The harness rollback path executed, the connection was released, and an independent fresh-connection post-check found no persistent Phase 3E.14V records or accounting changes.

This phase did not produce a usable physical-write ceiling for permanent fixture setup.

## Authorization and safety

- Authorized target: local `eazinvoice_test` only.
- Purpose: one rollback-only measurement of the 38-logical-effect fixture contract.
- Measurement attempts: **1 / 1**.
- Permanent fixture setup: not authorized and not performed.
- Expense browser acceptance: not performed.
- Migrations, cleanup, source/configuration changes, staging, commit, push, and deployment: none.

## Repository baseline

- Branch: `main`.
- HEAD at execution: `fc5b196942249c61cb953f96f94195718a44b4f3`.
- Staging index: empty.
- Existing worktree changes and untracked files were preserved.

## Database identity

The explicit `.env.test.local` connection was used; no normal `DATABASE_URL` fallback was used.

- Database: `eazinvoice_test`.
- Role: `eazinvoice_test_runtime`.
- Server: local `::1`, port `5432`.
- PostgreSQL: `17.11`.
- Schema: `public`.
- Search path: `"$user", public`.

## Harness and fixture contract

Source review and Phase 3E.14U tests verified the intended shared transaction design:

- One externally owned transaction and advisory transaction lock.
- Transaction-scoped persistence adapter for `mutateState` and direct `save` operations.
- Serialized save queue and explicit `flush()` support.
- Internal transaction-control statements rejected by the rollback-only client.
- The exact six supported setup operations were attempted: E2E identity fixture, canonical account initialization, bank account, cash account, Expense category, and balanced opening balance.

The logical contract remained 38 effects: 7 identity/auth, 20 canonical accounts, 2 operational ledgers, 2 bank-account records, 1 category, and 6 period/opening-balance effects.

## External side-effect assessment

The attempted setup path used the local store and PostgreSQL persistence path only. No email, webhook, queue, browser, migration, file, or external accounting API operation was invoked. The failure occurred at the first PostgreSQL state-document write, before setup could proceed.

## Measurement result

The transaction started successfully and reached the first persistence operation. PostgreSQL rejected the state-document insert with:

`new row violates row-level security policy for table "eazinvoice_state_documents"`

Because the callback failed before completing the setup sequence:

- Serialized write queue flush: **not executed**; no queued setup write could complete.
- Completed physical INSERT effects observed: **0**.
- Completed physical UPDATE effects observed: **0**.
- Completed physical DELETE effects observed: **0**.
- Completed physical row effects observed: **0**.
- Fixture footprint: **not measured**.
- Defensible permanent setup ceiling: **unresolved**.

The zero counts are observed completed effects, not a claim that the full 38-effect setup would have zero physical effects.

## Rollback and independent post-check

The shared harness has an unconditional rollback in its `finally` path. After the failed attempt, a separate fresh PostgreSQL connection verified:

- Database identity remained `eazinvoice_test` / PostgreSQL 17.11.
- `eazinvoice_state_documents` contained 0 rows.
- `eazinvoice_records` contained 0 business rows.
- No `phase-3e14v-*` user records existed.
- No `Phase 3E.14V` business records existed.
- No `phase-3e14v-opening` journal/opening-set records existed.

This matches the documented empty accounting baseline from Reports 282 and 283. No persistent fixture or financial record was left behind.

## Blocking defect and next action

The measurement cannot proceed until the initial fixture-creation path has an explicitly authorized and correctly scoped PostgreSQL RLS context. The current harness cannot infer a business context before the first business exists, and the runtime role is not permitted to create the initial state document under the active policy.

This is an RLS/test-fixture transaction-context blocker, not evidence of an Expense accounting defect. A later correction must establish the minimum safe bootstrap authorization for the initial fixture operation, preserve tenant isolation, and be independently tested before another measurement attempt. No automatic retry is permitted under this phase.

## Final output

PHASE: `3E.14V`  
DATABASE: `eazinvoice_test`  
USER AUTHORIZATION: explicitly granted  
MEASUREMENT ATTEMPTS: `1 / 1`  
SHARED TRANSACTION: verified until RLS write gate  
SERIALIZED WRITE FLUSH: not executed  
TRANSACTION: rolled back  
LOGICAL FIXTURE EFFECTS: `38`  
PHYSICAL INSERTS: `0 completed effects observed`  
PHYSICAL UPDATES: `0 completed effects observed`  
PHYSICAL DELETES: `0 completed effects observed`  
TOTAL PHYSICAL ROW EFFECTS: `0 completed effects observed`  
POST-ROLLBACK DATABASE: unchanged / no Phase 3E.14V records  
NONROLLBACKABLE EFFECTS: none observed  
FUTURE SETUP WRITE CEILING: unresolved  
PERSISTENT FINANCIAL WRITES: `0`  
SOURCE CHANGES: none in this measurement phase  
STAGING: empty  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
REPORT: `288-phase-3e14v-postgresql-footprint-measurement.md`
