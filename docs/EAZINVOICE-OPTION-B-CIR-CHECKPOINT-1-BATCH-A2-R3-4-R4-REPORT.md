# EazInvoice Option B CIR Checkpoint 1 — Batch A2 R3.4 R4

## Classification

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_4_R4_PARTIAL`

Both requested source-level enforcement contracts were implemented and covered by offline tests. The result remains PARTIAL because PostgreSQL compilation, catalog state, historical data and behavioral execution were not authorized.

## Contract A — restrictive reconciliation

File: `database/design/option-b-corrected-track/implementation/group-a2-r3-3-restrictive-reconciliation-CANDIDATE-NOT-APPROVED.sql`

The executable blocks now:

- Maintain separate legacy and replacement inventories with distinct ordered key arrays and predicates.
- Resolve constraint-backed and standalone legacy identities separately.
- Reject missing or ambiguous legacy objects and replacements.
- Compare replacement attributes, ordering options, predicates, expressions, NULL semantics and readiness flags.
- Reject unexpected `pg_depend` dependency types inside executable `DO` logic.
- Preserve primary-key exclusion and perform no removal, `DROP` or `CASCADE` operation.

Relevant executable sections: lines 46–80 and 84–112.

## Contract B — pre-uniqueness enforcement

File: `database/design/option-b-corrected-track/implementation/group-a2-r3-3-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql`

The existing 13 duplicate checks remain. Additional executable checks now:

- Validate existing expected-name indexes against ordered columns, predicate and NULL semantics.
- Treat absent intended new indexes as acceptable.
- Reject incompatible or ambiguous existing indexes.
- Reject unresolved ownership for required historical uniqueness decisions.
- Preserve provider namespace/event uniqueness and distinguish namespace-qualified identities.

Relevant executable sections: lines 43–56 and the appended catalog/ownership gate before `COMMIT`.

## Requirement-to-test matrix

| Requirement | Source evidence | Offline test | Status |
|---|---|---|---|
| Replacement definition compatibility | Restrictive reconciliation `DO $$` block | `R3.4 restrictive reconciliation is an executable fail-closed gate` | Implemented offline |
| Replacement NULL semantics and index options | `indnullsnotdistinct`, `indoption::smallint[]` checks | Same focused test | Implemented offline |
| Dependency rejection | `pg_depend` and `deptype NOT IN` enforcement | Same focused test | Implemented offline |
| Duplicate historical identities | 13 `RAISE EXCEPTION` checks | `R3.4 restrictive reconciliation is an executable fail-closed gate` | Implemented offline |
| Existing incompatible index rejection | Pre-uniqueness catalog `DO $$` block | Same focused test plus full suite | Implemented offline |
| Ambiguous ownership rejection | Ownership checks in pre-uniqueness `DO $$` block | Full applicable suite | Implemented offline |
| Descriptor canonical comparison | `tests/helpers/a2-r3b-validators.mjs` | Public validator drift test | Implemented offline |

The SQL source checks are not claims of PostgreSQL runtime success; they require separately authorized PostgreSQL 17 compilation and execution.

## Regression results

Focused command:

```powershell
node --test tests/option-b-gate-2b-a-batch-a2-r3-b.test.js tests/option-b-gate-2b-a-batch-a2-r3-4.test.js
```

Result: **26 passed, 0 failed, 0 skipped, 0 todo**.

Full applicable command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*'} | ForEach-Object FullName
node --test $files
git diff --check
```

Result: **281 passed, 0 failed, 0 skipped, 0 todo**. `git diff --check` completed without errors.

## Preserved controls

The R3 validator improvements, execution-disabled descriptors, external dependency allowlist, artifact hashes, frozen source, Stage B/D corrections, behavioral fixture, financial architecture and FIN-01–FIN-27 were retained. Frozen combined source remains SHA-256:

`CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`

No operational manifest, numbered migration, role, grant, RLS policy or application behavior was changed.

## Nonexecuted acceptance scenarios

Prepared scenarios include: missing replacement; wrong ordered attributes; wrong predicate; wrong NULL semantics; wrong owner relation; protected primary-key-backed object; unexpected foreign-key or `pg_depend` entry; duplicate historical identity; duplicate company identity; ambiguous ownership; provider namespace collision; same event ID across distinct namespaces; incompatible existing index; and absent intended new index. Each must be run against a disposable PostgreSQL 17 target before acceptance.

## Remaining gates

1. PostgreSQL 17 syntax/compilation of both candidate SQL files.
2. Actual catalog verification of legacy/replacement OIDs, definitions and dependencies.
3. Historical duplicate and ownership audit results.
4. Concurrency control between audit snapshot and any future unique-index creation.
5. Independent review of all artifact hashes and the candidate-only execution lockout.

Stage 3 remains NO-GO. No PostgreSQL, SQL, migration or operational action was executed.
