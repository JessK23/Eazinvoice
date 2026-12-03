# Batch A1 Unit 05 Exact Dependency Allowlist

Status: `EAZINVOICE_OPTION_B_GATE_2B_A_CIR_CHECKPOINT_1_PARTIAL`

The broad `classid`/`deptype` acceptance was removed. Unit 05 now permits only the complete expected PostgreSQL relationship:

`classid = pg_class`, `objid = old_index_oid`, `objsubid = 0`, `refclassid = pg_constraint`, `refobjid = old_constraint_oid`, `refobjsubid = 0`, `deptype = 'i'`.

Every dependency row referencing either the historical constraint or supporting index is compared against that complete tuple. Unmatched foreign-key, pg_class, pg_constraint, OID, sub-object or dependency-type relationships fail closed. The replacement index still requires exact columns, uniqueness, validity, readiness, no predicate/expression, and `indnullsnotdistinct IS FALSE`; removal remains restrictive and occurs only after replacement verification.

Unit 05 SHA-256 changed from `A2D27EF171A750818BF8740D8C0EF81B9216E0C3300C124B1541676E4548BDF2` to `9B80D5A2BBB8559384738E15249BB9C82A48E585A654E3D2453BDC3CE6862B4C`.

Targeted regression: 9 tests passed, covering the exact tuple and seven mutated dependency identities/types. Broader applicable offline suite: 212 passed, 0 failed. These are synthetic source checks only and do not establish PostgreSQL 17 catalog behavior.

Unit 01 and Unit 04 were unchanged during this correction. No PostgreSQL connection, SQL execution, migration, audit, role, grant or service operation occurred.
