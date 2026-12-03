# U05-R4A outgoing dependency design

For every legacy or replacement FK, the expected tuple shape is:

`(classid=pg_constraint, objid=constraint_oid, objsubid=0, refclassid, refobjid, refobjsubid, deptype)`.

Expected symbolic set:

1. One `pg_class` child relation tuple per individual child key attribute, `deptype=a`, with `refobjsubid=child_attnum`.
2. One `pg_class` parent relation tuple per individual parent key attribute, `deptype=n`, with `refobjsubid=parent_attnum`.
3. One `pg_class` supporting-index tuple, `refobjsubid=0`, `deptype=n`.
4. Equality-operator tuples only if the authoritative source and pinned-object rules establish that they are stored; otherwise unresolved operator dependencies fail closed.

R4B must compare expected-minus-actual and actual-minus-expected sets, reject duplicate multiplicity, and apply the same contract to the two expected-present legacy FKs. Minimum cardinality is explicitly insufficient.
