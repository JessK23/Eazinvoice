# WP01-U05 PostgreSQL 17.11 source investigation 01

Classification: `EAZINVOICE_BATCH_A3_WP01_U05_PG17_SOURCE_INVESTIGATION_01_PARTIAL`

Release: `REL_17_11`; tag commit: `083ac033419f690758508e08c1736089384bbee8`.
Source base: https://raw.githubusercontent.com/postgres/postgres/REL_17_11/

## A — Pinned objects

`src/include/access/transam.h:196` declares `FirstUnpinnedObjectId` as `12000`. `src/backend/catalog/catalog.c:343–389` implements `IsPinnedObject`: OIDs at or above 12000 are unpinned; large objects are unpinned; `pg_catalog.pg_public` and databases are explicit exceptions; other initdb-created objects below the boundary are pinned. Text equality OID 98 is below the boundary and is therefore pinned unless an exception applies. Classification: SOURCE_CONFIRMED.

`src/backend/catalog/pg_depend.c:63–132` (`recordMultipleDependencies`) calls `isObjectPinned` and omits pinned referenced objects. It explicitly states that duplicate dependencies are not checked. Classification: SOURCE_CONFIRMED.

`src/backend/catalog/dependency.c:1574–1708` shows callers can pass dependency lists and that pinned references are skipped; no general deduplication guarantee was found. Classification: SOURCE_CONFIRMED. A future validator must compare multiplicity itself.

## B — Outgoing FK dependencies

`src/backend/catalog/pg_constraint.c:51–337` (`CreateConstraintEntry`) constructs automatic dependencies for child attributes, normal dependencies for parent attributes and the supporting index, and also constructs normal dependency addresses for the equality operators. `src/backend/catalog/dependency.c:2826–2835` (`record_object_address_dependencies`) removes duplicate addresses before recording. `src/backend/catalog/pg_depend.c:63–132` then omits pinned OID 98. Therefore, for ordinary nonpartitioned same-type text FKs, the persisted inventory is child-column AUTO tuples, parent-column NORMAL tuples, and one supporting-index NORMAL tuple: `2k+1` rows; the operator addresses are constructed but do not persist because OID 98 is pinned. This distinction is SOURCE_CONFIRMED. Partitioned/inherited branches add dependencies and are outside this contract.

`recordMultipleDependencies` does not deduplicate duplicate input tuples. Classification: SOURCE_CONFIRMED.

## C/D — FK trigger constructors

`src/backend/commands/tablecmds.c:12353–12400` (`CreateFKCheckTrigger`) creates AFTER ROW INSERT mask 5 `RI_FKey_check_ins` and AFTER ROW UPDATE mask 17 `RI_FKey_check_upd`; it copies `deferrable` and `initdeferred` from the FK.

`src/backend/commands/tablecmds.c:12416–12540` (`createForeignKeyActionTriggers`) creates parent-side AFTER ROW DELETE mask 9 and UPDATE mask 17 triggers. NO ACTION copies FK deferral; CASCADE explicitly sets both flags false. Therefore CASCADE action triggers are nondeferrable and initially immediate even if the FK declaration is deferrable. Classification: SOURCE_CONFIRMED.

The four supported role contracts are exactly: child INSERT/check mask 5; child UPDATE/check mask 17; parent UPDATE/noaction mask 17; parent DELETE/noaction or cascade mask 9. `pg_proc.dat:3927–3961` identifies the RI procedures; `SystemFuncName` resolves them in `pg_catalog`. `pg_trigger.h` defines the trigger event constants used to derive these masks. Classification: SOURCE_CONFIRMED.

## E — Internal trigger dependencies

`src/backend/commands/trigger.c:1051–1062` records an internal dependency from each internally generated trigger to its constraint: `(pg_trigger, trigger_oid, 0, pg_constraint, constraint_oid, 0, i)`. The same trigger also has a normal dependency on its RI procedure (`trigger.c:1040–1048`). The four incoming constraint dependencies are the four RI triggers in the supported ordinary nonpartitioned relationship; procedure dependencies are outgoing from the trigger, not additional incoming references to the constraint. Partitioned/inherited relationships can add other constraint dependencies and are explicitly unsupported by this profile. Classification: SOURCE_CONFIRMED for the ordinary path; LIVE_VERIFICATION_REQUIRED for actual catalog rows.

## F — EazInvoice profiles

Profile A historical journal FK: one text column; arrays `[98]`; outgoing count 3; DELETE CASCADE action is immediate/nondeferrable; check triggers retain FK deferral (historical FK not deferrable); four role-specific incoming tuples.

Profile B ordinary NO ACTION FK: one or two text columns; arrays `[98]` or `[98,98]`; outgoing count 3 or 5; all NO ACTION triggers copy the FK deferral flags; nondeferrable declarations are immediate.

Profile C reciprocal event/journal FK: three text columns; arrays `[98,98,98]`; outgoing count 7; NO ACTION action/check triggers copy `DEFERRABLE INITIALLY DEFERRED`; candidate declarations are `NOT VALID`; four role-specific incoming tuples.

Unsupported: partitioned or inherited subsidiary constraints, non-text/operator-family variants, SET NULL/SET DEFAULT/RESTRICT profiles, expression or partial supporting indexes, unexpected trigger roles, and any relation where exact identity or multiplicity cannot be established.

## Source evidence inventory

Snapshots are under `docs/research/postgresql-rel-17-11/` and were retrieved from the official REL_17_11 raw source. Hashes: `transam.h` `0DFE9EF6D15F672EC7862E7322C74D4AEB7B8ED44BDBFDBA996C8DBF51DC1BDB`; `catalog.c` `DE16C1288E5696565693196ADFF14888E969B280E01D73005F36664A86F28CBE`; `pg_depend.c` `4747FE5A42E4188A3CECA7579613D172F0AD9AEE6E2216AC56CED2CCC581448F`; `dependency.c` `D6A4378E09114EE297083C7FDB07D96A470352EA9816717A25220AE9DDC6BA41`; `pg_constraint.c` `FB2B2460E4C29278855CA91C256636AE4DA284D6EB3A25E73BE0F8232F97F5EA`; `tablecmds.c` `9DA6EFA639944F240E40DC4E7DA98BE647A6AB435996533DFC58DC52B07D0AA2`; `trigger.c` `7862DB14061F2817E7DC9A6C7B1A888F5A53BA1FA74DD259482DBD09ADF86F04`; `pg_proc.dat` `E22A6A9D26EB6ACCB1C3A75398DBC6EC1E90C30FC010E729C943FE7AF83615DC`; `pg_trigger.h` `2A6DC488CAF665947F578FD67E18A02F4BEFED9855A54D9FD48C57F4E9C1B745`; operator-family files retain their previously recorded hashes.

Remaining uncertainty is limited to live catalog confirmation and exact behavior outside the supported ordinary nonpartitioned profile. No PostgreSQL connection or SQL execution occurred.
