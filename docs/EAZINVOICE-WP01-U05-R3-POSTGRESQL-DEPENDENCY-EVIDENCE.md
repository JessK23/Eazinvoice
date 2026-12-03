# U05-R3 PostgreSQL 17.11 dependency evidence

This is source evidence only; no PostgreSQL connection or catalog query was executed.

| Contract | PostgreSQL 17.11 source | Derived rule |
|---|---|---|
| FK constructor inputs | `pg_constraint.c`, `CreateConstraintEntry`, lines 47–78 and 116–132 | Child key, parent key and equality-operator arrays are supplied independently. |
| Dependency storage and pinned objects | `pg_depend.c`, `recordMultipleDependencies`, lines 46–61 and 98–132 | Referenced object sub-IDs are stored; pinned referenced objects are skipped. |
| Internal FK trigger association | `trigger.c`, `CreateTrigger`, lines 102–125 | Nonzero `constraintOid` creates a trigger-to-constraint dependency. |
| Dependency tuple fields | `pg_depend.c`, lines 126–132 | The seven fields are dependent class/object/sub-ID, referenced class/object/sub-ID and dependency type. |

URLs:

- https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/catalog/pg_constraint.c
- https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/catalog/pg_depend.c
- https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/catalog/dependency.c
- https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/commands/tablecmds.c
- https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/commands/trigger.c

The candidate now requires individual child and parent sub-IDs, the supporting index, and four exact replacement trigger roles. It rejects operator dependency rows rather than accepting arbitrary operator OIDs. This is deliberately fail-closed pending live/source-complete proof of the exact non-pinned operator set and historical CASCADE trigger contract.
