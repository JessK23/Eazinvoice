# DEP-01 Closure Register

| Finding | Status | Evidence |
|---|---|---|
| DEP-F01 fixed application contract | Implemented | `scripts/render-compatibility-contract.mjs`; `scripts/render-app-predeploy.mjs` |
| DEP-F02 mandatory RLS/FORCE RLS | Implemented | Fixed `rlsTables`; empty inventory rejected |
| DEP-F03 migration prerequisite | Implemented | Fixed `requiredMigrations` contract; non-empty ledger remains required |
| DEP-F04 restricted identity | Blocked | No approved restricted Render connection supplied |
| DEP-F05 collectors | Implemented | Tables, columns, constraints, indexes, roles, memberships and RLS queries |
| DEP-F06 connection safety | Implemented offline | TLS rejectUnauthorized, bounded timeouts, rollback and cleanup |
| DEP-F07 behavioral tests | Partial | 5/5 focused synthetic tests; broader live behavior deferred |
| DEP-F08 CLI/evidence/deployment | Partial | CLI and archive verified; live integration/deployment blocked |

No migration, role, grant, RLS, service or Render mutation was performed.
