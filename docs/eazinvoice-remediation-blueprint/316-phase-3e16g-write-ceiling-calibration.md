# Phase 3E.16G — Physical Write-Ceiling Calibration

## Verdict

**ROLLBACK-ONLY CALIBRATION REQUIRES AUTHORIZATION**

This phase performed read-only analysis only. No PostgreSQL mutation, Expense posting, reversal, fixture change, source change, commit, push, or deployment occurred.

## Verified baseline

The existing RLS-aware inspection confirmed the approved local target and fixture state:

- `eazinvoice_test` / `eazinvoice_test_runtime`
- PostgreSQL 17.11
- Alpha bank balance INR 17,850
- Alpha cash balance INR 500
- Open October 2026 period
- Historical `exp_0012` present
- No prior Phase 3E.16 acceptance Expense

## Transaction and budget scope

The real API persistence adapter creates a fresh write-footprint guard for each `mutateState` call. Consequently:

1. The INR 250 posting has one guarded PostgreSQL transaction.
2. The reversal has a separate guarded PostgreSQL transaction.
3. The INR 501 cash rejection reaches validation inside a guarded request but should perform zero DML and must not create a state snapshot.

The current guard is therefore per mutation transaction, not one cumulative three-step budget. The runner must supply separate defensible ceilings for the posting and reversal, or a cumulative mechanism must be added before execution; it must not silently assume one ceiling covers both.

## Why source-only derivation is insufficient

Each successful state mutation calls `saveStateToPostgresWithinTransaction`, which performs several classes of effects:

- state-document version/update;
- indexed-record replacement;
- pruning of normalized financial tables;
- core and financial projection synchronization;
- audit persistence; and
- divergence checks where applicable.

The physical count depends on the current table cardinalities and the projected state after the operation. UPSERTs and projection replacement are deliberately classified as unclassified or affected-row effects by the instrumentation. Existing historical fixture-write measurements are not transferable to these two Expense mutations, and unit tests do not establish the live SQL row counts.

The repository’s `derivePostgresWriteBudget` utility can calculate a ceiling only after it receives verified before/after table counts for each bounded projection refresh and explicit direct-effect maxima. Those live before/after counts are not currently available for the posting and reversal sequence without exercising the real adapter.

## Minimum safe calibration plan

Authorize one isolated rollback-only calibration against `eazinvoice_test` that:

- verifies database, role, baseline token, fixtures and balances;
- loads the authoritative state through the same PostgreSQL adapter;
- executes one synthetic INR 250 posting through the real mutation path;
- flushes and records the complete footprint;
- restores the pre-calibration state before any commit;
- independently verifies no new Expense/journal/state version remains;
- repeats the same process for one reversal only if the posting state can be represented inside the same controlled rollback procedure; and
- separately records that the INR 501 cash rejection has zero DML.

Posting and reversal must not be described as one transaction unless the real application transaction boundaries are preserved. If the adapter cannot faithfully roll back the two committed application transactions independently, the calibration must stop and report that limitation rather than approximate it.

## Required outputs before live acceptance

- Numeric posting ceiling and derivation.
- Numeric reversal ceiling and derivation.
- Confirmation that the rejected cash path produces zero DML.
- Baseline token and independent post-rollback verification.
- Confirmation that the Playwright runner supplies the same approved ceilings to the guarded API process.

## Safety result

- Database writes: **0**
- Rollback-only measurement: **not executed**
- Live Expense acceptance: **not executed**
- Production access: **none**

The next action is a separately authorized rollback-only calibration, after which the existing PostgreSQL Playwright runner can be given measured per-transaction ceilings.
