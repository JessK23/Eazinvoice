# Report 285 — Phase 3E.14S PostgreSQL Fixture Write-Footprint Measurement

Date: 2026-10-14  
Package: ACCT-EXPENSE-01  
Execution mode: explicitly authorized one-time rollback-only measurement

## Final verdict

**BLOCKED — TRANSACTION CONTAINMENT NOT VERIFIED**

The measurement did not start because the mandatory pre-write containment gate failed. No PostgreSQL write, fixture creation, financial posting, API startup, migration, cleanup, source change, staging, commit, push, or deployment occurred.

## Authorization and baseline

The user explicitly authorized one rollback-only measurement against local `eazinvoice_test`. The repository remained on `main` at the expected baseline `fc5b196942249c61cb953f96f94195718a44b4f3`; existing worktree changes were preserved and the staging index remained empty.

The previously verified database identity remains local `eazinvoice_test`, PostgreSQL 17.11, public schema. No measurement transaction was opened.

## Inspection utility validation

Report 284’s utility was inspected and its focused tests remain passing. It is:

- disabled by default;
- guarded against production and non-test database names;
- in-memory only;
- able to classify executed insert/update/delete/merge results;
- not a route and not a connection or transaction manager;
- unable by itself to prevent a caller from committing.

The utility can instrument a client only after a caller supplies that client and a footprint collector. It is not wired into `withPostgresTransaction()` or `withAuthoritativeStateMutation()` as an execution-level inspection option.

## Manifest reconciliation

The proposed setup remains 38 logical effects:

- 7 identity/auth records;
- 20 canonical ledgers;
- 2 operational ledgers;
- 2 bank-account records;
- 1 Expense category state record;
- 1 accounting period;
- 1 opening-balance set;
- 1 journal;
- 3 journal lines;
- 1 period-history record.

The current database still has no businesses, ledgers, bank accounts, or October 2026 period. No operation was attempted.

## Containment analysis

The supported PostgreSQL mutation path is transactional and advisory-locked when a single mutation is invoked through `withAuthoritativeStateMutation()`. That is sufficient for one mutation, but it does not prove that the complete proposed setup can run in one shared transaction:

1. `createE2eFixture()` internally opens its own authoritative mutation transaction.
2. Business/account initialization, bank/cash creation, category creation, and opening-balance creation are separate public operations and each may open another mutation transaction.
3. The footprint utility has no integration point that can attach one collector to all of those operations while retaining one transaction owner.
4. Running the operations sequentially would measure multiple committed transaction boundaries, which is outside the rollback-only authorization.
5. Starting the API would not solve this: the normal API operations would still own their individual transactions, and the phase prohibits an unreviewed harness or source change.

Therefore the required conditions—one shared connection, one transaction, no internal commit, no independent pool writes, and one collector covering every operation—cannot be proven from the current implementation without adding or explicitly authorizing a test-only transaction harness/integration.

## External and nonrollbackable effects

No operation was executed, so no external side effect occurred. Source review identifies generated application IDs and possible PostgreSQL sequence behavior as effects that would need to be observed separately; rollback would not automatically establish sequence restoration. No email, webhook, queue, browser, or production operation was invoked.

## Measurement result

| Measure | Result |
|---|---:|
| Measurement attempts | 0 of 1 |
| Physical inserts | not measured |
| Physical updates | not measured |
| Physical deletes | not measured |
| Total physical row effects | not measured |
| Transaction | not started |
| Rollback | not applicable |
| Post-rollback database | not applicable; no writes occurred |
| Persistent financial writes | 0 |

No write footprint may be inferred from the 38 logical effects.

## Required next authorization

A future phase must add or authorize one of the following narrowly bounded mechanisms:

- a test-only transaction harness that accepts an existing PostgreSQL client and executes the entire fixture sequence without opening nested transactions; or
- a safe integration option in the authoritative mutation wrapper that attaches the collector and exposes a rollback-only mode without production routes or commit capability.

That correction must be independently tested before another rollback-only attempt. It must also account for application ID generation, PostgreSQL sequences, state-document replacement, indexed records, core synchronization, financial synchronization, and audit rows.

## Final output

PHASE: 3E.14S  
DATABASE: `eazinvoice_test`  
AUTHORIZATION: explicitly granted  
MEASUREMENT ATTEMPTS: 0 / 1  
TRANSACTION: not started  
LOGICAL SETUP EFFECTS: 38  
PHYSICAL INSERTS: not measured  
PHYSICAL UPDATES: not measured  
PHYSICAL DELETES: not measured  
TOTAL PHYSICAL ROW EFFECTS: not measured  
POST-ROLLBACK DATABASE: not applicable; unchanged because no writes started  
NONROLLBACKABLE EFFECTS: none occurred; sequence risk remains untested  
FUTURE SETUP WRITE CEILING: unresolved  
PERSISTENT FINANCIAL WRITES: 0  
SOURCE CHANGES: none  
STAGING: empty  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
REPORT: `285-phase-3e14s-postgresql-fixture-write-footprint-measurement.md`  
FINAL VERDICT: **BLOCKED — TRANSACTION CONTAINMENT NOT VERIFIED**
