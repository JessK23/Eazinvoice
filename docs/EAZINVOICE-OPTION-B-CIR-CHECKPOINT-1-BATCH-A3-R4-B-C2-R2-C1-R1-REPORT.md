# Batch A3 R2-C1-R1 — Schema Transition and Fixture Completion

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_C1_R1_PARTIAL`

## Completed

- Corrected the earlier blocker classification: A3 Unit01 already introduces `eazinvoice_financial_events.company_id`.
- Added the historical-to-target transition audit with separate historical, candidate, and target layers.
- Updated the alignment protocol with the three-layer rule.
- Replaced the comment-only fixture with rollback-bounded target-stage SQL containing synthetic users, business, two companies, company ledger accounts, event-first posting, exact reciprocal verification, manual journal, isolated expected failures, deferred checking, and rollback.
- Updated structural tests to reject comment-only substitutions and require executable fixture tokens.

## Source-backed operational dependency

`apps/api/src/postgres-financial-sync.js:158-243` still uses replacement-style persistence and omits `company_id` from the financial-event insert at lines 219-220. This remains a Checkpoint 2 operational dependency. Operational writers were not modified.

## Offline verification

Focused command:

```text
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js
```

Result: 20 passed, 0 failed, 0 skipped, 0 todo.

`git diff --check`: no whitespace errors; existing line-ending normalization warnings only.

The fixture was not executed. No PostgreSQL connection or SQL execution occurred, so SQL compilation, actual SQLSTATE/constraint behavior, RLS visibility and concurrency remain unverified.

## Remaining blockers

1. Full applicable regression suite must be rerun after this fixture change.
2. Live PostgreSQL target-stage compilation and behavior are required.
3. Unit05 catalog/dependency allowlisting remains incomplete.
4. Polymorphic source mappings remain incomplete for applicable labels including `provider_settlement` and `expense`.
5. Operational persistence compatibility remains deferred to Checkpoint 2.

Overall architecture alignment: `PARTIAL`; Batch A3 remains `PARTIAL`; Stage 3 remains `NO-GO`.
