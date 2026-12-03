# EazInvoice WP01-R3M Report

Classification: `EAZINVOICE_BATCH_A3_WP01_R3M_SOURCE_VERIFIER_PARTIAL`

Implemented without changing Unit06 SQL:

- Relation-and-attribute type maps now derive from the five named historical migrations plus canonical/Unit01/Unit03 sources.
- Historical inputs require identifiable repository paths and all five required sources.
- Unit06 row types are compared to relation-specific source types.
- FK semantics now distinguish `NOT DEFERRABLE`, defaults, `MATCH`, actions, `NOT VALID`, and initial deferral.
- Enforcing child/parent relation identity is checked in executable context.
- Four R3L false-positive mutations and additional source mutations are tested.

Results:

- Focused: 10/10 passed.
- Applicable offline regression: 327/327 passed.
- `git diff --check`: no diff errors; existing line-ending warnings only.

Remaining blocker: application-trigger associated constraint name/type/deferral and internal PostgreSQL FK-trigger expected-property assertions remain intentionally deferred to R3N. Live catalog, historical-data and operational verification remain unauthorized.

No PostgreSQL connection, SQL execution, migration, role, grant, RLS, service, VM or production operation occurred.
