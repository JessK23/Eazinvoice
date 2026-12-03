# WP01 Unit05 R6 Final Defect Closure Register

| Defect | Offline assessment | Evidence | Status |
|---|---|---|---|
| DEF-01 | relationship identity and action predicates are executable | `scripts/a3-unit05-source-verifier.mjs`, Unit05 mutation tests | CLOSED OFFLINE |
| DEF-02 | replacement CASCADE/NO ACTION semantics are mutation-tested | Unit05 mutation suite | CLOSED OFFLINE |
| DEF-03 | incoming mismatch rejection remains enabled | verifier and incoming mutations | CLOSED OFFLINE |
| DEF-04 | unconditional execution lockout remains present | candidate prefix and lockout mutation | CLOSED OFFLINE |
| DEF-05 | expected-absent identity substitution is rejected | absent-row mutation | CLOSED OFFLINE |
| DEF-06 | required contract data is consumed by executable parsing | compiler/verifier path; no unused requiredContracts array found | CLOSED OFFLINE |
| DEF-07 | relationship row parser binds ordered identities and semantics | `validateRelationships` and named mutations | CLOSED OFFLINE |
| DEF-08 | dependency substitutions are rejected with multiplicity preserved | OUT40 and IN32 mutations | CLOSED OFFLINE |
| DEF-09 | trigger-role substitutions and duplicates are rejected | trigger-role mutation tests | CLOSED OFFLINE |
| DEF-10 | operator and nullability semantics are checked | semantics mutation tests | CLOSED OFFLINE |
| DEF-11 | disconnected/circular/filtered expected-state constructions are rejected | named verifier tests | CLOSED OFFLINE |
| DEF-12 | partition/inheritance unsupported structures are rejected | unsupported partition mutation | CLOSED OFFLINE |

These statuses mean offline source acceptance only. They do not establish live PostgreSQL catalog correctness.
