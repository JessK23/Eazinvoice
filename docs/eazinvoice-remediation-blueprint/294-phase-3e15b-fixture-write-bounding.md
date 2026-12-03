# Phase 3E.15B — Fixture Write-Footprint Bounding

## Final verdict

**BLOCKED — FOOTPRINT UNBOUNDED**

The Phase 3E.15A run proves that the guarded transaction and rollback path work, but it does not establish a universal physical-write ceiling or an enforceable transaction stop limit. Permanent fixture creation is not ready for authorization.

## Evidence reviewed

- Report 293 and its measured totals: 4,052 INSERT-classified rows, 0 UPDATE-classified rows, 3,597 deleted rows, 4,312 DML statements.
- `apps/api/src/postgres-write-footprint.js`.
- `apps/api/src/postgres-persistence-adapter.js`.
- `apps/api/src/postgres-state.js`.
- `apps/api/src/postgres-financial-sync.js`.
- `apps/api/src/postgres-core-sync.js`.
- `apps/api/src/store.js`, including `createE2eFixtureLocal`, period creation and opening-balance posting.

No database connection, fixture setup, source edit, or configuration change was performed in this phase.

## Why 38 logical effects amplify

Each persisted state mutation invokes `saveStateToPostgresWithinTransaction`. That path:

1. Writes the authoritative state document.
2. Deletes and rebuilds the generic `eazinvoice_records` projection for every state collection.
3. Prunes normalized financial tables.
4. Rebuilds normalized core and financial tables from the complete state snapshot.
5. Writes audit metadata and performs divergence checks.

The fixture operations are not one persistence write. User creation, business initialization, subscriptions, membership, ledger/account setup, bank/cash setup, category setup, period creation and opening-balance posting can each enqueue a state snapshot. The number of snapshots and the size of every snapshot determine the resulting row effects.

## Measurement limitation

The footprint collector records the SQL verb and `rowCount` only. It does not distinguish:

- a genuine INSERT from `INSERT ... ON CONFLICT DO UPDATE`;
- an UPDATE performed by an upsert from an INSERT;
- physical tuple churn from logical affected-row counts;
- row effects grouped by table in the retained report artifact.

Therefore, the reported 4,052 “INSERTs” are INSERT-classified affected rows, not proof of 4,052 physical PostgreSQL inserts. The 3,597 deletes are affected rows from replacement/pruning paths. The exact largest tables cannot be independently reconstructed from Report 293 because a standalone table-level effect matrix was not retained.

## Baseline dependence

The relevant replacement paths are state-size dependent. Their effects vary with:

- existing row counts in `eazinvoice_records` and normalized tables;
- the number of state snapshots persisted during setup;
- existing users, businesses and unrelated state collections;
- ledger, bank, period, journal and opening-balance collection sizes;
- conflict state for normalized upserts;
- any future setup operation that invokes `persist()`.

The empty-accounting baseline measured in Report 293 therefore supports only this statement: the exact tested sequence produced 7,649 affected rows under that exact baseline. It does not justify a universal ceiling for other baselines or future code paths.

## Ceiling and enforcement status

No fixed universal ceiling can be justified from the current evidence. A defensible future ceiling must be derived after a fresh pre-snapshot and exact operation sequence, for example:

`ceiling = measured affected-row budget for the verified baseline + explicitly approved variance`

with separate limits for SQL statements, affected rows, state snapshots, and non-transactional effects. The pre-snapshot must also record per-table counts and the measurement must retain a per-table/per-operation matrix.

The current harness does not enforce a stop limit. `createWriteFootprint()` only records effects, and `withRollbackOnlyPostgresTransaction()` rolls back after the callback; it does not abort when a row or statement budget is exceeded. Consequently, there is no verified pre-commit excess-write guard for permanent setup.

## Required correction before fixture authorization

Before authorizing permanent fixture creation, add or otherwise provide a separately accepted test-only guard that:

- tracks table, SQL operation, affected-row count and statement count;
- distinguishes upsert SQL from true inserts/updates in its reporting;
- aborts the transaction immediately when any approved budget is exceeded;
- retains a compact table-level matrix and operation trace;
- verifies state, sequence behavior and unrelated-business rows after rollback or commit;
- remains unavailable in production and does not broaden service-context privileges.

No such stop mechanism was implemented in this read-only phase.

## Final output

PHASE: `3E.15B`

MEASURED ROW EFFECTS: `7,649` affected rows in the exact Report 293 run  
WRITE AMPLIFICATION CAUSE: full-state projection replacement plus repeated snapshot persistence  
LARGEST AFFECTED TABLES: projection/normalized replacement paths identified; exact retained table breakdown unavailable  
CEILING: no universal fixed ceiling justified; baseline-dependent budget required  
CEILING ENFORCEMENT: not present in current harness  
FIXTURE CREATION: not authorized  
DATABASE WRITES: `0`  
SOURCE CHANGES: none  
STAGING: unchanged  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
VERDICT: **BLOCKED — FOOTPRINT UNBOUNDED**
