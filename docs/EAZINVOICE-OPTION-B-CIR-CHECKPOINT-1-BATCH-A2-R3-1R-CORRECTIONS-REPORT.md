# Batch A2-R3.1R Unit 01 Correction Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_1R_OFFLINE_PARTIAL`

## Scope and frozen work

Only Unit 01, its dependency hashes, and offline regression evidence were changed. Unit 02–08, Batch A1 SQL, numbered migrations, operational manifests and application persistence sources were not changed. Unit 02 remains accepted at source level with hash `5E03874140780DB37A3F0EC3BD60157A69B7F2CD64743E81A531A9973FCD38EB`.

## Unit 01 correction

Previous hash: `E85B17A81FE8E790C6412D6C9B8BC0DCFAF37EFCAE4365851BB3A1FDD6519D0B`.

New hash: `F6221578F08AF1F7B4357CBAF6B5D8345CDF78BB1E45A4C8FF55124EE0208088`.

The executable catalog gate begins at Unit 01 line 22. The exact financial matrix is at lines 25–50. Primary-key identity and ordered `conkey` verification is at lines 54–63. Historical ownership-column compatibility is at lines 64–70. Candidate-only preparation remains explicitly pending at lines 73–79 and is not classified as complete.

The unsupported `vendor_payment_reversals.original_payment_id → eazinvoice_payments.id` comparison was removed. The unresolved vendor-payment relationship remains deferred to A2-R3.2.

## Sixteen-row financial type matrix

| # | Child | Column | Parent | Column | Status |
|---:|---|---|---|---|---|
| 1 | vendor_bills | vendor_id | vendors | id | Implemented |
| 2 | credit_notes | source_invoice_id | invoices | id | Implemented |
| 3 | credit_notes | customer_id | customers | id | Implemented |
| 4 | vendor_credits | source_vendor_bill_id | vendor_bills | id | Implemented |
| 5 | vendor_credits | vendor_id | vendors | id | Implemented |
| 6 | payment_reversals | original_payment_id | payments | id | Implemented |
| 7 | payment_reversals | invoice_id | invoices | id | Implemented |
| 8 | vendor_payment_reversals | vendor_bill_id | vendor_bills | id | Implemented |
| 9 | vendor_payment_reversals | vendor_id | vendors | id | Implemented |
| 10 | customer_refunds | source_credit_note_id | credit_notes | id | Implemented |
| 11 | customer_refunds | source_invoice_id | invoices | id | Implemented |
| 12 | customer_refunds | source_payment_id | payments | id | Implemented |
| 13 | customer_refunds | customer_id | customers | id | Implemented |
| 14 | vendor_refunds | source_vendor_credit_id | vendor_credits | id | Implemented |
| 15 | vendor_refunds | source_vendor_bill_id | vendor_bills | id | Implemented |
| 16 | vendor_refunds | vendor_id | vendors | id | Implemented |

Each row uses `pg_attribute` and `format_type(atttypid, atttypmod)` and fails closed for missing objects, columns or incompatible types.

## Canonical and primary-key evidence

- Canonical `eazinvoice_companies.id`, `eazinvoice_companies.business_id`, and `eazinvoice_businesses.id` are checked through catalog type reads.
- Seven historical `company_id` columns are compared to the canonical company identifier type.
- Seven historical `business_id` columns are compared to the canonical company/business and parent-business identifier type after preparation columns exist.
- Required primary-key names, exact one-column cardinality, ordered key columns and text types are checked using `pg_constraint.conkey`, `pg_attribute.attnum`, `array_position`, and `format_type`.
- Resource preparation does not enforce final ownership nullability.

## Tests

Focused command:

```text
node --test tests/option-b-gate-2b-a-batch-a2.test.js
```

Result: 7 passed, 0 failed.

Applicable regression command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -match '^(option-b-phase-2b[1-7]|option-b-gate-2b-a.*|option-b-gate-2b-a-remediation-r[1-4].*)\.test\.js$'} | ForEach-Object FullName; node --test $files
```

Result: 219 passed, 0 failed, 0 skipped, 0 todo. Node syntax validation passed. `git diff --check` reported no whitespace errors; existing line-ending warnings remain.

The independent expected matrix is asserted in `tests/option-b-gate-2b-a-batch-a2.test.js`; it checks all 16 exact pairs, rejects the unsupported vendor-payment assumption, and requires `conkey`/ordered attribute inspection.

## Descriptor hashes

- Dedicated A2 descriptor: `9B6417DD55278DF18C1B5A2CE246C8A0F65CA49F75CA889CE07B425AE10EFFAA`
- Broad descriptor: `EE9749B61C20CB1A25FFDD88079535F66D96BE473CF1EBA6653F667C35C3E5E2`
- Updated A2 test: `453760A2FFE307485DC47CA65D3712687744D82747F01AEBC977F6244BAF2E45`

## Remaining blockers

- Candidate-only table definitions and targets remain a coordinated A2-R3.2 prerequisite.
- Legacy payment/invoice relationship remains unresolved and unaccepted.
- Historical business-rule uniqueness indexes must not be enforced before successful duplicate audits; this remains A2-R3.3.
- PostgreSQL catalog compilation and live data/nullability verification were not performed.
- All candidate SQL remains non-executable; Stage 3 and PostgreSQL execution remain NO-GO.
