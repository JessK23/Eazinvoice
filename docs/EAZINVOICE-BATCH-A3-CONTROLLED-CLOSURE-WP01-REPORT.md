# Batch A3 Controlled Closure Work Package 01

## Decision

`EAZINVOICE_BATCH_A3_CONTROLLED_CLOSURE_WP01_PARTIAL`

This package closes bounded offline defects only. No PostgreSQL connection, SQL execution, migration, historical audit, role/grant change, service startup, or operational activation occurred.

## Completed offline

- Unit05 now uses `smallint[]`-compatible catalog attribute arrays, explicit expected parent relations, exact relation checks, per-relationship deferrability, bounded dependency inspection and read-only evidence output.
- Unit06 now orders candidate `VALIDATE CONSTRAINT` statements before post-validation assertions and includes the two previously omitted relationship constraints.
- The cumulative JSON register contains individual mandatory IDs rather than grouped ranges.
- Closure tests invoke the validator and test duplicate IDs, unsupported classifications, missing evidence, Unit05 mutation behavior, and Unit06 ordering/count.
- Descriptor hashes were updated for Unit05 and Unit06.

## Evidence inventory

| Artifact | Status |
|---|---|
| `database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql` | present; SHA-256 `9615C2F6F0E53782E3464FDF2CB0B96C36A47FAE46D5F85E748477268BDB102B` |
| `database/design/option-b-corrected-track/implementation/group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql` | present; SHA-256 `7924D3296F8D10A2C2626E08F7F243535BA16082E1A5D7285A81EA37307BFB87` |
| `docs/EAZINVOICE-BATCH-A3-CUMULATIVE-ARCHITECTURE-CLOSURE-REGISTER.json` | present; 38 individual mandatory IDs |
| `scripts/a3-closure-register-validator.mjs` | present; authoritative ID and status checks |
| Master Architecture Plan / complete FIN-01..FIN-32 source | not fully located in the current repository inventory; architecture acceptance remains blocked |

## Requirement status

| Requirement | Classification |
|---|---|
| 01-A closure integrity | Partial; individual ID inventory and fail-closed status checks implemented; structured artifact/hash evidence is not yet fully represented on every register entry |
| 01-B Unit05 exact catalog enforcement | Partial; offline candidate strengthened; exact `conindid`, opclass, collation, ordering and full dependency allowlist require live PostgreSQL evidence |
| 01-C Unit06 sequence/assertions | Partial; candidate ordering and 20-statement assertion added; not executed |
| 01-D meaningful mutation verification | Partial; validator-invoking tests cover current scope, but full requested catalog mutation matrix remains incomplete |
| C1-R2 residuals | Open/partial; concurrency and behavioral acceptance remain unexecuted |
| C2-RES-01..07 | Open/partial; accounting exception, lineage, lifecycle and unresolved source-label work remains |
| C3-RES-01..07 | Partial; bounded corrections preserved in the register |
| FP-01..FP-20 architecture audit | Partial; authoritative architecture references are incomplete |

## Testing

Focused command:

```text
node --test tests/a3-r2c3-catalog-closure.test.js tests/a3-structural.test.js tests/a3-r4b-contract.test.js tests/a3-r2c2-source-authority.test.js
```

Result: **28 passed, 0 failed, 0 skipped, 0 todo**.

Applicable suite command:

```text
node --test <tests matching option-b-phase-2b*, option-b-gate-2b-a*, a2-*, a3-*>
```

Result: **321 passed, 0 failed, 0 skipped, 0 todo**.

`git diff --check` passed with existing line-ending warnings only.

## Remaining blockers

Live catalog verification, historical data checks, actual validation execution, complete source lifecycle protections, unresolved application lineage, concurrency acceptance, complete FP-01..FP-20 evidence, Batch A2 closure, migration-safety approval, and operational acceptance remain blocked. Overall Batch A3 and CIR Checkpoint 1 remain PARTIAL.
