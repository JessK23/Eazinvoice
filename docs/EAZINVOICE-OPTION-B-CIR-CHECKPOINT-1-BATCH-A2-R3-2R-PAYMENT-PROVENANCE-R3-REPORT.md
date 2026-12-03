# A2-R3.2R Payment Provenance R3

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

The bounded correction updates only payment provenance. No PostgreSQL, SQL,
migration, role, grant, application or service operation occurred.

## Corrections

1. Parent payment direction now requires non-null `customer` or `vendor` direction,
and the identity constraint requires a customer identity for customer payments or
vendor bill/vendor identity for vendor payments. `invoice_id` remains optional.
2. Customer refunds now use the exact customer-specific payment target
`(company_id,id,payment_direction,customer_id)` when `customer_id` is present.
3. Historical evidence now includes migrations 015, 016, 017, 023, 038, 039, 040,
041 and 044 in the review package.
4. The behavioral SQL candidate now contains transactional fixture creation,
positive inserts and explicit rejection checks; it remains excluded from operational
execution and was not run.

Structural SQL:
`database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql`

SHA-256: `535C6EC3B38BC6855352EFDFDFB5CD99B3DADC359E79BF7B0FF7A6181FE860DC`

Payment test SHA-256: `1525572B2E3CF8F229616B745CA7A302C270CF1E9B13E9D5560A54924BC97507`.

Behavior SQL SHA-256: `4AED4E28EA6625118A96DB05BAC36876FF933B62AC51051216E0BDC14ACF4007`.

## Verification

Focused suite: 12 passed, 0 failed, 0 skipped, 0 todo.

Applicable offline suite: 232 passed, 0 failed, 0 skipped, 0 todo.

Node syntax checks and `git diff --check` passed. Static tests do not prove
PostgreSQL enforcement; behavioral SQL remains unexecuted.

Remaining activation blockers are historical classification, writer compatibility,
PostgreSQL compilation/catalog verification and live disposable acceptance. Stage 3
remains NO-GO.
