# FAC-C01-B Original DEF-01–DEF-12 Closure Register

The original identities are preserved exactly. Offline classifications distinguish source evidence from live catalog verification.

| ID | Original deficiency | Current evidence | Classification |
|---|---|---|---|
| DEF-01 | Contradictory historical FK presence declarations | typed present/absent contract parsing and mutation | CLOSED — OFFLINE VERIFIED |
| DEF-02 | Incorrect replacement CASCADE delete action | relationship action predicate and mutation | CLOSED — OFFLINE VERIFIED |
| DEF-03 | Over-restrictive historical dependency rejection | fixed OUT40 declarations and dependency mutations | CLOSED — OFFLINE VERIFIED |
| DEF-04 | Trigger verification restricted to NO ACTION | TRG32 role declarations and role mutations | CLOSED — OFFLINE VERIFIED |
| DEF-05 | Missing approved-contract SHA-256 verification | approved contract hash recorded and checked by evidence process | PARTIALLY CORRECTED — independent runtime trust remains unresolved |
| DEF-06 | Unused `requiredContracts` array | no unused array; executable compiler/verifier path | CLOSED — OFFLINE VERIFIED |
| DEF-07 | Disconnected string-occurrence assertions | typed executable parsing and mutation coverage | CLOSED — OFFLINE VERIFIED |
| DEF-08 | OUT40 derived from observed catalog arrays | fixed contract-bound OUT40 inventory | CLOSED — OFFLINE VERIFIED |
| DEF-09 | IN32 derived from observed trigger selection | fixed contract-bound IN32 inventory | CLOSED — OFFLINE VERIFIED |
| DEF-10 | Tautological supporting-index comparison | independent expected attributes plus normalized observed key sequence | CLOSED — OFFLINE VERIFIED; live catalog pending |
| DEF-11 | Missing equality-operator-array verification | contract fields and verifier predicates for operator arrays | CLOSED — OFFLINE VERIFIED; live OID state pending |
| DEF-12 | Missing contract-bound nullability verification | child/parent nullability predicates and mutations | CLOSED — OFFLINE VERIFIED; live catalog pending |

Applicable evidence is in `scripts/a3-unit05-source-verifier.mjs`, `scripts/a3-unit05-contract-compiler.mjs`, candidate SQL, and `tests/a3-unit05-source.test.js`. Gate C requirements are recorded separately and are not used to relabel offline deficiencies.
