# U05-R4A incoming trigger dependency design

Replacement NO ACTION role matrix:

| Role | Function | Mask | Relation |
|---|---|---:|---|
| referencing insert | `pg_catalog.RI_FKey_check_ins` | 5 | child |
| referencing update | `pg_catalog.RI_FKey_check_upd` | 17 | child |
| referenced update | `pg_catalog.RI_FKey_noaction_upd` | 17 | parent |
| referenced delete | `pg_catalog.RI_FKey_noaction_del` | 9 | parent |

Each role must resolve to exactly one internal, enabled trigger associated with the exact constraint and opposite relation. Each incoming tuple must be `(pg_trigger, trigger_oid, 0, pg_constraint, constraint_oid, 0, i)`. All incoming catalog classes must be inspected before filtering. The historical journal-line-to-journal relationship requires a separate CASCADE delete role contract and must not inherit replacement NO ACTION semantics.

Historical CASCADE replacement for the delete role: `pg_catalog.RI_FKey_cascade_del`, mask 9, parent relation, nondeferrable and initially immediate. Each role resolves exactly once; aggregate cardinality is insufficient.
