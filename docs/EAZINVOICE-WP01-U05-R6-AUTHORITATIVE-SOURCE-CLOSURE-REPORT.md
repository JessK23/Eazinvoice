# WP01 Unit05 R6 Authoritative PostgreSQL Source Closure

## Result

Repository-only closure with one targeted correction. No PostgreSQL connection, SQL execution, migration execution or operational activation occurred.

### R6-B01 — supporting-index key normalization

The candidate previously assigned `pg_index.indkey` directly to an `int2[]` and compared it with an independently constructed array. PostgreSQL array equality includes dimensions and lower bounds, so equal key values can compare unequal when bounds differ. The candidate now normalizes the observed vector through ordered `unnest(... WITH ORDINALITY)` before comparison at `database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql` near the `target_key` declaration.

The verifier skeleton checksum was updated only because this demonstrated source correction changed the protected enforcement block. New verifier skeleton hash: `44480eda7807d68960b427c607759072d6a810b80474d8a214649cdecb73af0f`.

Targeted regression result: Unit05 189/189 PASS; cumulative 39/39 PASS.

## Remaining source limitations

- The locally retained PostgreSQL REL_17_11 snapshot records commit `083ac033419f690758508e08c1736089384bbee8`; independent release provenance remains a separately recorded limitation.
- Pinned equality-operator dependency treatment is source-consistent but the live pinning status of OID 98 remains unverified.
- Actual PostgreSQL catalog identities, dependency rows and trigger metadata remain unverified.
- Historical migration-chain completeness remains conditionally unresolved.

Gate A remains conditionally approved. Gate B remains PARTIAL pending the individual source-backed reconciliation and provenance limitations. Gate C was not executed. Stage 3 remains NO-GO.

## Commit-pinned source retrieval

On 2026-12-02, the explicitly authorized official raw GitHub commit `083ac033419f690758508e08c1736089384bbee8` was retrieved into `docs/research/postgresql-rel-17-11-authoritative-083ac033/`. Four previously retained files were byte-identical to the commit-pinned copies: `pg_constraint.c`, `tablecmds.c`, `trigger.c` and `pg_operator.dat`. The complete 14-file retrieval is covered by `SOURCE-MANIFEST.sha256` in that directory. This closes the local provenance comparison gap, while deployed catalog verification remains Gate C.
