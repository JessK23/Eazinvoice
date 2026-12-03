# A2-R3.2R Payment Provenance R2

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

## Corrected SQL

File: `database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql`

Previous SHA-256: `3307EBA82B5D730CBE6B97F00811C0D1640454DA1427BEA843B3836A5BB984C6`

Current SHA-256: `56D0FC2EA6AE99921BE0A1000F1A2A3D08F0578D6FE784FFFD22DFD8046DC6CA`

The candidate now contains separate exact targets for general, customer and
vendor payments; customer FKs use only `(company_id, payment_id, direction)`;
vendor FKs retain bill/vendor components; parent classification requires explicit
direction and customer or vendor identity; and conditional companion checks cover
optional source-payment references. No payment/invoice FK was restored.

## Evidence status

| Requirement | Status |
|---|---|
| Customer provenance FKs | Implemented candidate |
| Vendor provenance FKs | Partial; historical nullability and catalog compilation remain unverified |
| Parent payment classification | Implemented candidate, subject to historical validation |
| Optional source-payment semantics | Implemented candidate |
| Unallocated customer payments | Preserved; invoice reference remains optional |
| Behavioral PostgreSQL enforcement | Deferred to separately authorized disposable PostgreSQL testing |

Behavioral candidate SQL:
`tests/fixtures/option-b-r3-2r-payment-provenance.behavior.sql`

It is intentionally non-executable and was not run.

## Tests

Focused command:
`node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-payment.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-structural.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r.test.js`

Result: 11 passed, 0 failed, 0 skipped, 0 todo.

Applicable offline suite: 231 passed, 0 failed, 0 skipped, 0 todo.
Syntax checks and `git diff --check` passed. No PostgreSQL connection or SQL
execution occurred.

Remaining gates are historical classification, application-writer compatibility,
PostgreSQL catalog compilation and live behavioral acceptance. Stage 3 remains
NO-GO.
