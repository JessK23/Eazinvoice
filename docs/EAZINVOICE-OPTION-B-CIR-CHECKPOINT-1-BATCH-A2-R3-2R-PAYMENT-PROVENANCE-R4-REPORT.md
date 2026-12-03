# A2-R3.2R Payment Provenance R4

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

Completed the three bounded corrections in candidate-only source. No PostgreSQL,
SQL, migration, role, grant, application or service operation occurred.

1. Customer refunds now require `customer_id IS NOT NULL` whenever
`source_payment_id` is supplied.
2. Customer reversals now prepare `customer_id` before adding an exact
customer-payment composite FK and a mandatory customer-identity check.
3. The behavioral SQL candidate now targets real EazInvoice tables, verifies
required constraints, performs positive inserts and uses PL/pgSQL exception blocks
to test expected SQLSTATE and constraint names. It remains unexecuted and excluded
from operational paths.

Structural SQL current SHA-256:
`CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`

Payment assertion test SHA-256:
`53AB3B9C396917B23E37A9ACD324E8EC28B536E81FBFFB9A4E44DCB9DDAC3036`

Behavioral SQL candidate SHA-256:
`8EAAD37E7E3549B25DB66B26454E6F0173FF4C3A593B8D5FC786527F0FACBB8C`

Focused tests: 13 passed, 0 failed, 0 skipped, 0 todo.

Applicable offline suite: 233 passed, 0 failed, 0 skipped, 0 todo.

Syntax checks and `git diff --check` passed. The behavioral SQL was not executed.

Historical direction conversion (`customer_payment`/`vendor_payment` to the
candidate values), historical customer mapping, writer compatibility and
PostgreSQL compilation/live acceptance remain activation blockers. Stage 3 remains
NO-GO.
