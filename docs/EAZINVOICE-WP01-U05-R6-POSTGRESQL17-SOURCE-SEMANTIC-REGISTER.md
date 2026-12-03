# PostgreSQL 17.11 Source Semantic Register

Local evidence reviewed under `docs/research/postgresql-rel-17-11`:

| Source | Reviewed semantic area |
|---|---|
| `src/backend/catalog/pg_constraint.c` | constraint identity and catalog construction |
| `src/backend/commands/tablecmds.c` | relationship and supporting-index handling |
| `src/backend/commands/trigger.c` | trigger creation, masks and deferral |
| `src/include/catalog/pg_operator.dat` | operator catalog identity |

The local evidence records release `REL_17_11` and expected commit `083ac033419f690758508e08c1736089384bbee8`. This is repository evidence only; release provenance and actual server catalog behaviour remain unresolved until separately authorized verification.

The candidate's structural checks cover relation identity, ordered attributes, operator/collation arrays, nullability, dependency tuple identity, trigger roles, deferral and unsupported partition/inheritance guards. Matching an operator OID alone is not treated as sufficient proof of namespace or operand semantics.
