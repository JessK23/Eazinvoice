# WP01 Unit05 R5 defect closure register

Evidence basis: integrated TRG32-IN32 package, Unit05 source tests (185/185), Unit06 cumulative tests (39/39), and source inspection. This is offline evidence only.

| Defect | Result | Evidence | Limitation |
|---|---|---|---|
| DEF-01 | PASS offline | Candidate legacy presence/absence contracts; mutation coverage | Live catalog unverified |
| DEF-02 | PASS offline | Historical CASCADE/NO ACTION declarations and targeted mutation | Live trigger semantics unverified |
| DEF-03 | PASS offline | No broad legacy dependency exemption | Live catalog unverified |
| DEF-04 | PASS offline | Individual trigger-role fixtures, including historical CASCADE | Live trigger identity unverified |
| DEF-05 | PASS offline | Approved contract SHA-256 `27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6` | Trust provenance remains offline |
| DEF-06 | PASS offline | Integrated verifier uses compiled contract data | Independent semantic review remains limited |
| DEF-07 | PASS offline | Relationship and generated-declaration drift tests | SQL/catalog equivalence remains live-only |
| DEF-08 | PASS offline | 40/40 OUT40 substitutions and multiset fixtures | No live `pg_depend` evidence |
| DEF-09 | PASS offline | 32/32 trigger and 32/32 incoming substitutions | No live trigger/`pg_depend` evidence |
| DEF-10 | PASS offline | Independent index-key and supporting-index mutation tests | No live index catalog evidence |
| DEF-11 | PASS offline | Equality-array substitution tests for all relationships | Operator OIDs require live verification |
| DEF-12 | PASS offline | Child/parent nullability substitution tests | Historical deployed nullability requires live verification |

Overall source acceptance: `PARTIAL`; no operational approval is implied.
