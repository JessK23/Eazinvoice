# U05-R2 Dependency Matrix

For each replacement FK, the executable candidate requires the exact `pg_depend` tuple fields `classid`, `objid`, `objsubid`, `refclassid`, `refobjid`, `refobjsubid`, and `deptype`. It requires outgoing dependency cardinality of `1 + child-key-count + parent-key-count`, child-attribute automatic dependencies, parent-attribute normal dependencies, and the supporting unique-index normal dependency. It requires four internal trigger-to-constraint incoming dependencies with dependency type `i`, exact subobject zero, and no unexpected rows.

The candidate does not claim live catalog verification. Equality-operator dependency persistence and exact trigger-role identities remain a live/source-contract blocker and are fail-closed for acceptance.
