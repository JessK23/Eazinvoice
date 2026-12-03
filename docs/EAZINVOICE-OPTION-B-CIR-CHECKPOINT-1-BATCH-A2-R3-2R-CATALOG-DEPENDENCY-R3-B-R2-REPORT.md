# A2-R3.2R Deliverable 2 R3-B R2 — bounded source-defect closure

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_R3_B_R2_PARTIAL`

## Evidence table

| Area | Result | Evidence |
|---|---|---|
| Stage B exact generated expressions | IMPLEMENTED AND OFFLINE VERIFIED | Stage B expected-expression inventory and normalized `pg_get_expr` comparison |
| Stage B ordinary/stored-generated classification | IMPLEMENTED AND OFFLINE VERIFIED | Stage B `expected_kind`, `attgenerated` and missing-row failure |
| Stage B relation/type/PK checks | IMPLEMENTED AND OFFLINE VERIFIED | Stage B `relkind`, `format_type`, normalized `attname::text` checks |
| Stage B stage-specific nullability | IMPLEMENTED BUT LIVE VERIFICATION REQUIRED | Explicit nullable expectations remain false until later ownership enforcement |
| Stage D opclass/collation identity | IMPLEMENTED BUT LIVE VERIFICATION REQUIRED | Qualified namespace identities; collation OID zero is represented as `<none>` |
| Stage D duplicate detection | IMPLEMENTED BUT LIVE VERIFICATION REQUIRED | Restricted A2 target set and material catalog signatures; no `pg_node_tree` grouping |
| 48-statement preservation | IMPLEMENTED AND OFFLINE VERIFIED | Frozen SHA-256 anchor and fixed 18/7/23 source inventory |
| Dependency graph closure | IMPLEMENTED AND OFFLINE VERIFIED | Reusable per-descriptor validator and intended-reason negative tests |
| PostgreSQL compilation/deparsing/runtime behavior | BLOCKED | Phase 2C only; no connection or SQL execution authorized |

The frozen source remains SHA-256 `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`. Accepted Stage A/C/E statements were not redesigned.

## Offline tests

Focused command: `node --test tests/option-b-gate-2b-a-batch-a2-r3-b.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-r2.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-staged-dependencies.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-catalog.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-structural.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-payment.test.js`

Result: **28 passed, 0 failed, 0 skipped, 0 todo**.

Applicable command: `node --test tests/option-b-gate-2b-a-batch-a2-r3-b.test.js <all tests matching option-b-phase-2b[1-7], option-b-gate-2b-a.* and option-b-gate-2b-a-remediation-r[1-4].test.js>`.

Result: **285 passed, 0 failed, 0 skipped, 0 todo**. Node syntax checks and `git diff --check` pass, with only pre-existing line-ending warnings.

## Remaining gates

Actual PostgreSQL 17 catalog compilation, expression deparsing, collation/opclass runtime values, historical audits, restrictive uniqueness reconciliation, Deliverable 3 behavior and operational activation remain deferred or blocked. No PostgreSQL, SQL, migration, database, role, grant, RLS, service or production operation occurred. Stage 3 remains NO-GO.
