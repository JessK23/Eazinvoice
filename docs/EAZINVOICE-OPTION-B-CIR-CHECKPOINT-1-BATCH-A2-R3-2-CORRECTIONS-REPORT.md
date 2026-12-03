# Batch A2-R3.2 Corrections Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2_OFFLINE_PARTIAL`

## Implemented in this package

- Unit 01 ownership verification is sequenced after the seven `company_id` preparation statements; the accepted 16-pair matrix and primary-key checks remain intact.
- The rejected `a2_payment_reversals_payment_invoice_fk` was removed from Unit 03.
- The corresponding `a2_payments_company_invoice_uq` target was removed from Unit 02.
- Unit 03 retains independent company-scoped payment and invoice references without imposing one-payment/one-invoice allocation semantics.
- Added Unit 09 as a separate candidate-only preparation gate. It validates the source-backed reservation resource, canonical ownership and reservation/payment targets, and fails closed when any of the four candidate definitions is absent.
- Added dependency edges for candidate preparation and Unit 02→Unit 03 ordering.
- Regression evidence now rejects the legacy payment/invoice relationship and checks preparation ordering.

## Changed hashes

| File | SHA-256 |
|---|---|
| Unit 01 | `378D885C79D7A3FF6BFEB1680AD51634349AD0E26C434340C3F7F42FE1F8CE89` |
| Unit 02 | `C4FDE891669B283F86BD1B5C4F399B100A4EABF970B5D2E6A6D5AB2A90436B01` |
| Unit 03 | `BD4FCE55D3C47519E103DC089853E2B955E1B2F08887B1339AEC8393BC24589E` |
| Unit 09 | `F301F78FC253B662CF5E0F0A84F58D9AE46D1BA760D811259FB05BF26AE8BD6A` |

Units 04–08 remain unchanged from their frozen pre-R3.2 hashes.

## Candidate-resource status

The repository contains an authoritative candidate definition for `eazinvoice_payment_refund_reservations` in `company-payment-allocation-integrity-CANDIDATE-NOT-APPROVED.sql`. No authoritative creation definitions were found for the other three named candidate resources. Unit 09 therefore fails closed rather than inventing tables or classifying absent resources as verified.

The reservation path includes canonical `(company_id,business_id)` ownership, payment linkage and a composite reservation target. Allocation lineage, candidate allocation reversals, candidate payment reversals and candidate refund events remain blocked pending authoritative definitions and A2-R3.2 follow-up.

## Vendor-payment finding

The historical schema stores `vendor_bill_id` on `eazinvoice_payments` (`database/migrations/015_vendor_bills_purchase_accounting.sql:44-47`) and stores vendor-payment reversal records in migration 017. Application code emits vendor-payment accounting events and uses `vendorPaymentReversals` (`apps/api/src/accounting-service.js:660-785`, `apps/api/src/postgres-financial-sync.js:308-337`), but no separate authoritative vendor-payment persistence table was established. No new table or relationship was invented.

## Relationship checklist

| Resource | Relationship result | Status |
|---|---|---|
| Historical vendor bills | company/business ownership; vendor composite FK | Existing candidate; live/catalog validation pending |
| Historical credit notes | source invoice/customer and company ownership | Existing candidate; live/catalog validation pending |
| Historical vendor credits | source bill/vendor and company ownership | Existing candidate; live/catalog validation pending |
| Payment reversals | original payment and optional invoice independently scoped | Legacy composite payment/invoice coupling removed; allocation lineage deferred |
| Vendor payment reversals | vendor bill/vendor independently scoped | Vendor-payment authority unresolved |
| Customer refunds | credit note/invoice/payment/customer references | Existing candidate; nullable semantics require R3.3/R3.4 validation |
| Vendor refunds | vendor credit/bill/vendor references | Existing candidate; nullable semantics require R3.3/R3.4 validation |
| Refund reservations | canonical ownership and payment target | Implemented in Unit 09; candidate definition prerequisite |
| Candidate allocation reversals | exact allocation lineage | Blocked; authoritative definition absent |
| Candidate payment reversals | original payment target | Blocked; authoritative definition absent |
| Candidate refund events | reservation/allocation lineage | Blocked; authoritative definition absent |

## Test evidence

Focused command:

```text
node --test tests/option-b-gate-2b-a-batch-a2.test.js
```

Result: 8 passed, 0 failed.

The applicable full suite remains required after final hash reconciliation. No PostgreSQL, SQL, migration, role, grant, RLS, application or service operation was performed.

## Deferred work

- Historical duplicate audits and uniqueness replacement: A2-R3.3.
- Final validation, mandatory ownership and immutability integration: A2-R3.4.
- Candidate definitions and exact allocation/refund lineage: unresolved A2 structural dependency.
- Vendor-payment persistence architecture: owner decision required.
- PostgreSQL catalog compilation and live data verification: future live gate.

Execution remains disabled; Stage 3 remains NO-GO.
