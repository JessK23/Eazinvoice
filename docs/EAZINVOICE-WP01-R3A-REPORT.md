# EazInvoice WP01-R3A — Closure Validator Implementation

## Decision

`EAZINVOICE_BATCH_A3_CONTROLLED_CLOSURE_WP01_R3A_OFFLINE_READY`

The bounded closure-validator objective is implemented and meaningfully verified offline. This does not close financial correctness, Unit05/Unit06 live catalog requirements, independent acceptance, or operational authorization.

## Corrections

- Evidence paths now use repository-relative forward-slash paths.
- Absolute Windows/POSIX, UNC, drive-relative and traversal paths are rejected.
- Repository realpath containment is enforced.
- Symlinks/junction-like reparse escapes are rejected through component inspection.
- Evidence must be a regular file and is bounded to 1 MiB by default.
- Actual SHA-256 is verified.
- Evidence requirement IDs and allowed evidence types are independently validated.
- Completion claims require an independently defined verifier; the current set is intentionally empty, so unsupported `complete-offline` claims fail closed.
- Independent acceptance claims are rejected because no authorized independent acceptance mechanism is provisioned.
- The submitted register cannot define its own completion authority or layer.

## Preserved requirements

All 38 mandatory IDs remain present. Current register classifications remain open/partial/blocked-live; no requirement was artificially closed. The approved baseline remains byte-identical and architecture decisions were not reopened.

## Tests

Focused command:

```text
node --test tests/a3-r2c3-catalog-closure.test.js
```

Result: **5 passed, 0 failed, 0 skipped, 0 todo**.

The tests invoke `validateEvidence` and `validateA3ClosureRegister` and cover repository-relative evidence, fabricated completion, absolute paths, wrong IDs, unsupported types, incorrect hashes and unsupported completion claims.

Applicable broader offline regression and `git diff --check` remain required for package verification; no PostgreSQL-dependent test was run.

## Remaining blockers

Unit05 exact PostgreSQL catalog semantics, Unit06 atomic validation, financial lineage, historical audit, independent acceptance and operational activation remain blocked. WP01-R3B, WP02 and R2-C5 were not started. Batch A3, CIR Checkpoint 1 and Stage 3 remain PARTIAL/NO-GO.
