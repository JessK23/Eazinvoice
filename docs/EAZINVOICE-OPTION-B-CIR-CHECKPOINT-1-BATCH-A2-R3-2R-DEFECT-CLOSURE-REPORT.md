# A2-R3.2R Material Structural Defect Closure

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

## Authoritative candidate

`database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql`

Current SHA-256: `715750C859F05D78BA1F6F5A82F5A82D050F2821C8AAC79E09BAAAEDD108D844`.

The prior SHA was `A2A5B51E2DC65A26B63141D5DFFFA7B2C916266F4DB897853792EBC40AD1CE52`.

## Defect status

| Defect | Result | Evidence |
|---|---|---|
| Ownership dependency inversion | Implemented offline | Preparation precedes catalog checks; descriptors no longer make preparation depend on Unit09 |
| Nullable allocation enforcement | Partial | Normalized presence/value identity and exact FK added; PostgreSQL compilation and parent immutability remain unverified |
| Index-before-column ordering | Implemented offline | Payment columns precede payment indexes/FKs |
| Payment direction/vendor provenance | Partial | Child direction columns and direction checks added; historical classification and writer compatibility remain blocked |
| Exact reservation target verification | Implemented offline candidate | Ordered `indkey`, `indnkeyatts`, `indnatts`, validity/readiness, predicate/expression checks added; live catalog unverified |
| Provider identity NULL bypass | Implemented offline candidate | Paired-presence check added; provider namespace trust contract remains unresolved |
| Descriptor/transaction reconciliation | Partial | Acyclic dependencies and external gates updated; responsibility register remains non-operational evidence |
| Regression assertion quality | Implemented offline coverage | Structural tests assert ordering, lineage, direction, paired identity and candidate lockout; not PostgreSQL enforcement proof |

## Scope boundary

The original Unit09 and recovered mutator files remain preserved. No numbered
migration, operational manifest, application writer, role, grant, RLS policy or
database was modified. Mutator behavioral defects remain Checkpoint 2 blockers.

## Tests

Focused command:
`node --test tests/option-b-gate-2b-a-batch-a2-r3-2r.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-structural.test.js`

Result: 7 passed, 0 failed, 0 skipped, 0 todo.

Applicable suite command:
`$files=Get-ChildItem tests -File | Where-Object {$_.Name -match '^(option-b-phase-2b[1-7]|option-b-gate-2b-a.*|option-b-gate-2b-a-remediation-r[1-4].*)\\.test\\.js$'} | ForEach-Object FullName; node --test $files`

Result: 227 passed, 0 failed, 0 skipped, 0 todo.

Node syntax checks and `git diff --check` passed. PostgreSQL behavioral tests were
not executed.

## Remaining gates

Historical mapping, PostgreSQL compilation/catalog validation, writer compatibility,
trusted provider namespace approval, historical classification, mutator behavior,
R3.3 audits and R3.4 validation remain required. Execution remains disabled; Stage
3 remains NO-GO.
