# A2-R3.2R Payment Provenance Defect Closure

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

## Corrected candidate

`database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql`

Before SHA-256: `715750C859F05D78BA1F6F5A82F5A82D050F2821C8AAC79E09BAAAEDD108D844`

After SHA-256: `3307EBA82B5D730CBE6B97F00811C0D1640454DA1427BEA843B3836A5BB984C6`

## Results

| Requirement | Result | Source evidence |
|---|---|---|
| Explicit non-null child directions | Implemented candidate | `*_direction_ck` checks require `IS NOT NULL` |
| Shared payment classification | Partial | Typed direction, vendor/customer identity checks added; historical population and writers remain blocked |
| Vendor reversal provenance | Partial | Direction-aware composite FK added; PostgreSQL compilation and historical mapping unverified |
| Vendor refund provenance | Partial | Optional source reference remains optional; supplied reference uses direction-aware FK |
| Customer reversal provenance | Implemented candidate | Direction-aware original-payment FK added |
| Customer refund provenance | Implemented candidate | Direction-aware source-payment FK added |
| Unallocated customer payments | Preserved | Parent direction may remain NULL pending historical classification; no invoice-required FK added |
| Contradictory classification | Implemented candidate | Parent identity check rejects vendor/customer field contradiction |

The shared `eazinvoice_payments` architecture is retained. No vendor-payment
table was introduced and no legacy payment/invoice composite FK was restored.

## Tests

Focused command:
`node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-payment.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-structural.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r.test.js`

Result: 11 passed, 0 failed, 0 skipped, 0 todo.

Applicable suite result: 231 passed, 0 failed, 0 skipped, 0 todo.
Syntax checks and `git diff --check` passed. PostgreSQL behavioral candidates were
not executed; static tests do not prove PostgreSQL enforcement.

## Remaining gates

Historical payment classification, application-writer compatibility, PostgreSQL
catalog compilation, role/privilege verification, provider trust and Checkpoint 2
mutator behavior remain activation blockers. No database or migration operation
occurred; Stage 3 remains NO-GO.
