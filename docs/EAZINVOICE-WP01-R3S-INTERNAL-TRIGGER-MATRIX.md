# WP01-R3S Internal Trigger Matrix

Offline source verification only; live PostgreSQL catalog verification is deferred.

| Role | Function | Mask | Owner → opposite | Candidate assertion | PG17 authority |
|---|---|---:|---|---|
| referencing_insert_check | RI_FKey_check_ins | 5 | child → parent | internal, enabled, exact constraint, deferrability | `pg_trigger.h` REL_17_11 lines 40–54, 85–122; `trigger.c` lines 102–157 |
| referencing_update_check | RI_FKey_check_upd | 17 | child → parent | same | same |
| referenced_update_action | RI_FKey_noaction_upd | 17 | parent → child | same | same; NO ACTION construction detail remains limited |
| referenced_delete_action | RI_FKey_noaction_del | 9 | parent → child | same | same; NO ACTION construction detail remains limited |

Unit06 also asserts exactly four associated triggers, `tgconstrrelid`, `conparentid=0`, ordinary non-partition relations, function namespace/identity, and individual deferral attributes. PostgreSQL 17 authoritative source retrieval was not performed in this repository-only task.
