# Unit05 PostgreSQL 17 Dependency Evidence

The candidate now compares complete dependency tuple fields (`classid,objid,objsubid,refclassid,refobjid,refobjsubid,deptype`) for the constraint object and rejects unexpected tuples. It dynamically binds child and parent relation OIDs, replacement `conindid`, and `conparentid=0`.

Authoritative references:

- PostgreSQL 17 `pg_constraint`: https://www.postgresql.org/docs/17/catalog-pg-constraint.html
- PostgreSQL 17 `pg_depend`: https://www.postgresql.org/docs/17/catalog-pg-depend.html
- PostgreSQL REL_17_11 `pg_constraint.c`: https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/catalog/pg_constraint.c
- PostgreSQL REL_17_11 `dependency.c`: https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/catalog/dependency.c
- PostgreSQL REL_17_11 `tablecmds.c`: https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/commands/tablecmds.c
- PostgreSQL REL_17_11 `trigger.c`: https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/commands/trigger.c

The complete expected incoming/outgoing dependency set for every ordinary FK cannot be established safely from source review alone in this phase; the candidate therefore remains fail-closed and Unit05 remains PARTIAL until a version-specific dependency allowlist is independently accepted.
