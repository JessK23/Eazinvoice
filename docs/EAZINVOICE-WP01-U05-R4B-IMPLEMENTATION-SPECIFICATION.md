# WP01-U05 R4B implementation specification

Documentation-only specification. It does not authorize or implement SQL changes.

1. Resolve every expected relation, constraint, index and attribute independently before comparing semantics.
2. Verify legacy presence/absence and full semantics; do not use presence as a proxy for correctness.
3. Verify replacement relation identity, ordered attributes/types, operator arrays, index contract, actions, deferral and validation.
4. Build expected outgoing dependency tuples from the exact relationship contract and compare expected-minus-actual and actual-minus-expected, including multiplicity. Do not use `actual_outgoing < expected_outgoing`.
5. Build four role-specific incoming trigger contracts independently and compare exact seven-field dependency tuples in both directions.
6. Reject unsupported relation structures and unresolved source contracts before any mutation-capable path.
7. Remove redundant self-comparison assertions; mutation tests must mutate an expected contract or observed fixture so a weakened validator demonstrably fails.
8. Preserve Unit06, the 38 closure IDs, architecture baseline, migration lockout and all frozen hashes.

| R3/R4A source gap | Required correction | Regression requirement |
|---|---|---|
| legacy semantics incomplete | full legacy identity/attrs/types/actions/validation | mutate each legacy field |
| dependency cardinality lower-bound | exact tuple-set equality and multiplicity | missing plus unexpected duplicate tuple |
| operator dependency treated as absence proof | verify `pg_constraint` arrays and pinned rule | wrong operator array and absent dependency |
| incoming aggregate role count | exact role/function/relation/mask/deferral contract | wrong role, duplicate role, wrong namespace |
| CASCADE constructor evidence incomplete | cite source branch and immediate/nondeferrable properties | historical CASCADE fixture |
| unsupported structures | reject partitioned/inherited/unsupported relations | unsupported relation fixture |

Operational implementation remains a future, separately authorized phase. No migration, catalog mutation, role change or database operation is part of this document.
