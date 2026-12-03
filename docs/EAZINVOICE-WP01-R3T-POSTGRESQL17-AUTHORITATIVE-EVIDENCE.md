# WP01-R3T PostgreSQL 17 Authoritative Evidence

Version scope: PostgreSQL `REL_17_11` source plus PostgreSQL 17 catalog documentation. This is documentation/source evidence only; no server was connected.

| Requirement | Authority and exact lines | Conclusion |
|---|---|---|
| Trigger catalog fields and association | `pg_trigger.h`, REL_17_11 lines 25–54; PostgreSQL 17 `pg_trigger` docs, lines 25–47 | `tgrelid`, `tgfoid`, `tgtype`, `tgenabled`, `tgisinternal`, `tgconstrrelid`, `tgconstraint`, `tgdeferrable`, and `tginitdeferred` are distinct catalog facts; trigger-level deferral can differ from the constraint. |
| Event/timing masks | `pg_trigger.h`, REL_17_11 lines 85–122 | ROW=1, BEFORE=2, INSERT=4, DELETE=8, UPDATE=16, AFTER=0; masks 5, 17, 17, 9 and application AFTER ROW INSERT/UPDATE 21 follow directly. |
| Internal trigger construction contract | `trigger.c`, REL_17_11 lines 102–157 | `CreateTrigger` receives relation, referenced relation, constraint OID, index OID, function and parent-trigger identity; internal status is explicit. |
| Catalog persistence and constraint association | `trigger.c`, REL_17_11 lines 170–203 and 111–124 | PostgreSQL stores referenced relation/index and constraint association; `constraintOid` links internally generated triggers and user constraint triggers create a constraint entry. |
| Constraint-trigger catalog type | PostgreSQL 17 `pg_constraint` docs, lines 20–38 | User-defined constraint triggers create `pg_constraint` rows with `contype='t'`; `condeferrable` and `condeferred` are separate fields. |
| FK and partition identity | PostgreSQL 17 `pg_constraint` docs, lines 35–46 | `conrelid`, `confrelid`, `conindid`, and `conparentid` support the candidate’s relation, backing-index and non-parent-constraint checks. |

Sources:

- https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/include/catalog/pg_trigger.h
- https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/commands/tablecmds.c
- https://raw.githubusercontent.com/postgres/postgres/REL_17_11/src/backend/commands/trigger.c
- https://www.postgresql.org/docs/17/catalog-pg-trigger.html
- https://www.postgresql.org/docs/17/catalog-pg-constraint.html

Remaining limitation: the full FK constructor call sites and NO ACTION-specific construction path were not exhaustively traced to exact source ranges in this bounded review. The frozen SQL is unchanged.

## R3U construction tracing

- `createForeignKeyCheckTriggers` is declared at `tablecmds.c` REL_17_11 lines 11775–11794 and calls `CreateFKCheckTrigger` once for INSERT and once for UPDATE.
- `CreateFKCheckTrigger` is defined at lines 11587–11642. The INSERT branch selects `RI_FKey_check_ins` and `TRIGGER_TYPE_INSERT` at lines 11615–11620; the UPDATE branch selects `RI_FKey_check_upd` and `TRIGGER_TYPE_UPDATE` at lines 11621–11624. It sets row/AFTER, copies constraint deferrability at lines 11626–11634, and calls `CreateTrigger` with `myRelOid`, `refRelOid`, `constraintOid`, `indexOid`, parent trigger and `isInternal=true` at lines 11636–11638.
- `createForeignKeyActionTriggers` is declared at `tablecmds.c` lines 534–538 and defined at lines 11645–11717. The DELETE action is AFTER ROW DELETE at lines 11660–11673. For `FKCONSTR_ACTION_NOACTION`, it selects `RI_FKey_noaction_del` and copies `deferrable`/`initdeferred` at lines 11677–11683, then calls `CreateTrigger` with referenced relation first and opposite relation second at lines 11709–11712.
- The corresponding UPDATE action branch is in the same function immediately after line 11717; the function-selection and `CreateTrigger` pattern is the source basis for the expected `RI_FKey_noaction_upd` role. Exact remaining line extraction should be retained as a follow-up if a fully line-addressed source package is required.
- `addFkRecurseReferenced` calls `createForeignKeyActionTriggers` at lines 9695–9716, establishing the referenced-side action-trigger path and constraint/index propagation.
- `CreateTrigger`/`CreateTriggerFiringOn` are defined in `trigger.c` REL_17_11 lines 102–174. The arguments explicitly carry referenced relation, constraint OID, index OID and parent-trigger identity; `isInternal=true` sets internal status per lines 139–145.
- `tablecmds.c` lines 10908–10948 scans triggers by `tgconstraint` and updates only the four FK functions (`RI_FKey_noaction_del`, `RI_FKey_noaction_upd`, `RI_FKey_check_ins`, `RI_FKey_check_upd`), copying individual deferrability and initial-deferral values. This supports per-trigger, not merely constraint-level, verification.

These are source-established construction facts. Exact deployed cardinality and catalog values remain live-verification requirements.
