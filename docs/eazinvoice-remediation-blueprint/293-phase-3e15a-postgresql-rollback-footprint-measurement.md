# Phase 3E.15A — PostgreSQL Rollback-Only Fixture Footprint Measurement

## Final verdict

**FOOTPRINT MEASURED — ROLLBACK VERIFIED — FURTHER BOUNDING REQUIRED**

The single authorized measurement completed inside the guarded shared PostgreSQL transaction. The existing transaction-local service context permitted the supported setup path. The serialized write queue flushed successfully, the transaction rolled back, and an independent post-check confirmed the database was unchanged.

The measured footprint is exact for this run and baseline. It is not automatically a universal maximum for every future database state because the persistence path replaces indexed projections and synchronizes normalized tables based on the current state.

## Authorization and baseline

- Target: local `eazinvoice_test` only.
- Role: `eazinvoice_test_runtime`.
- PostgreSQL: 17.11.
- Server: local `::1`, port `5432`.
- Schema: `public`.
- Search path: `"$user", public`.
- Measurement attempts: **1 / 1**.
- Branch: `main`.
- HEAD: `fc5b196942249c61cb953f96f94195718a44b4f3`.
- Staging index: empty.
- Existing worktree changes preserved.

The pre-measurement state contained 21 user rows, no businesses, no state document, no indexed business records, no ledger accounts, no bank accounts, no periods, no journals, and no Expense categories. Migration metadata was preserved and was not part of the fixture setup.

## Harness and service-context verification

The run used the Phase 3E.14T–3E.14U shared transaction harness and the Phase 3E.14Z guarded service context:

- one externally owned PostgreSQL connection and transaction;
- advisory transaction lock;
- transaction-local `app.rls_bypass=true` through the explicit test-only guard;
- direct-save operations serialized through the shared adapter queue;
- `flush()` awaited before rollback;
- nested `BEGIN`, `COMMIT`, and `ROLLBACK` rejected;
- no role switch, grant, policy, schema, or production behavior change.

The service context was used only by the guarded internal setup operation and was not exposed through HTTP.

## Fixture operations executed

The exact approved sequence was used:

1. Two synthetic users, two businesses, two subscriptions, and one membership through `createE2eFixture()`.
2. Alpha canonical account initialization.
3. Alpha bank account and operational ledger.
4. Alpha cash account and operational ledger.
5. One business-owned Expense category linked to the captured `5100` ledger.
6. October 2026 period creation and one balanced opening-balance journal:
   - debit bank ₹17,850;
   - debit cash ₹500;
   - credit opening-balance equity ₹18,350.

No Expense, reversal, browser action, historical mapping, migration, cleanup, or production operation was executed.

## Measured physical footprint

The instrumented client measured successful affected rows only:

| Operation | Physical rows |
|---|---:|
| INSERT | **4,052** |
| UPDATE | **0** |
| DELETE | **3,597** |
| **Total** | **7,649** |

The collector observed **4,312 DML statements**. Zero-row deletes and other zero-row mutations did not contribute to the physical row total.

The effect matrix included the following persistence layers:

| Layer | Observed behavior |
|---|---|
| Serialized state | State-document insert/update path participated in each authoritative save. |
| Generic indexed state | Existing indexed projection was replaced; the measurement observed substantial delete/reinsert churn. |
| Canonical and operational ledgers | Normalized ledger-account synchronization participated. |
| Bank/cash accounts | Normalized bank-account synchronization participated. |
| Period/opening balance | Period, opening-set, journal, journal-line, and period-history synchronization participated. |
| Financial/core projections | Synchronization and pruning paths participated in the same transaction. |
| Audit metadata | State-save audit activity participated in the transaction. |

The largest measured churn came from replacement of the generic indexed projection and repeated authoritative state saves. This is why 38 logical effects cannot be converted into a 38-row authorization ceiling.

## Queue, rollback, and post-check

- Serialized queue flush: **PASS**.
- All queued writes settled before rollback: **PASS**.
- Independent commit: none.
- Harness result: `rolledBack: true`.
- Fresh independent post-connection: same database, role, server, schema, and PostgreSQL version.
- `postRollbackUnchanged`: **true**.
- State document after rollback: absent, as before.
- Business, ledger, bank, category, period, opening-balance, journal, journal-line, and Phase 3E.15A fixture records after rollback: absent, as before.
- Existing user count and digest: unchanged.

No nontransactional email, webhook, queue, file, external API, authentication, or independent database effect was observed. PostgreSQL sequence movement, if any, was not captured as a row effect and must be considered separately before treating a permanent setup as fully reversible.

## Future setup authorization guidance

For the identical empty-accounting baseline, schema, configuration, and exact operation sequence, the measured physical footprint is **7,649 affected rows**. It should not yet be treated as a universal maximum. A later permanent setup authorization should require:

- a fresh identity and pre-snapshot;
- the same guarded service context and one transaction;
- an explicit ceiling of no less than the measured 7,649 rows, with stop-on-excess behavior;
- post-commit verification of exactly the intended fixture records;
- separate sequence and idempotency verification;
- no Beta or unrelated-business changes;
- no browser Expense acceptance in the fixture-creation authorization.

Because the current measurement did not retain a standalone operation-to-table artifact outside the emitted footprint summary, future authorization should also persist a compact table-level matrix before approving permanent setup. The measured aggregate is sufficient to establish scale, but not sufficient to eliminate baseline-dependent bounding.

## Final output

PHASE: `3E.15A`  
DATABASE: `eazinvoice_test`  
AUTHORIZATION: explicitly granted  
MEASUREMENT ATTEMPTS: `1 / 1`  
SHARED TRANSACTION: verified  
GUARDED SERVICE CONTEXT: verified  
SERIALIZED WRITE FLUSH: pass  
TRANSACTION: rolled back  
LOGICAL FIXTURE EFFECTS: `38`  
PHYSICAL INSERTS: `4,052`  
PHYSICAL UPDATES: `0`  
PHYSICAL DELETES: `3,597`  
TOTAL PHYSICAL ROW EFFECTS: `7,649`  
POST-ROLLBACK DATABASE: unchanged  
NONROLLBACKABLE EFFECTS: no external effects observed; sequence movement not independently captured  
FUTURE SETUP WRITE CEILING: `7,649` measured for this exact baseline; universal maximum unresolved  
PERSISTENT FINANCIAL WRITES: `0`  
SOURCE CHANGES: none in this measurement phase  
STAGING: empty  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
REPORT: `293-phase-3e15a-postgresql-rollback-footprint-measurement.md`
