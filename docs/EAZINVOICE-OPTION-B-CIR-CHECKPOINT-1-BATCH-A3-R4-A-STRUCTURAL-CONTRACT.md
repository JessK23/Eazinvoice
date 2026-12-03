# Batch A3 R4-A — Exact Structural Contract

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_A_PARTIAL`

The machine-readable contract is `database/design/option-b-corrected-track/batch-a3-r4a-financial-authority-contract.json`; validation is implemented by `scripts/a3-r4a-contract-validator.mjs`.

## Required sequence

Historical resource preflight → ownership preparation → post-preparation resource catalog → pre-uniqueness audit → composite unique targets → unique-target catalog → relationship preparation → historical integrity audit → restrictive reconciliation → constraint validation → mandatory ownership → ownership immutability.

This corrects the R3 defect in which Unit 02 depended on a post-creation unique-target gate before Unit 02 created the targets. R4-B must separate pre- and post-preparation checks.

## Source-backed relationship contract

The historical resources and types are established by migrations 008, 009, 013 and 023. The four company/id targets and five candidate composite financial relationships remain candidate evidence only. Legacy single-column and proposed company-scoped composite key arrays must not be compared for equality. Unit 05 must verify each relationship’s own child/parent arrays and exact catalog dependencies, with validation status checked in the stage where it is expected.

## Source authority

`apps/api/src/accounting-service.js` contains writers for invoice, payment, allocation, reversal, refund, expense, vendor bill/payment and credit paths. `apps/api/src/financial-reporting-service.js` contains reporting/reconciliation readers for those source types. `apps/api/src/postgres-financial-sync.js` persists event/journal and additional projections. The contract records these as competing paths until owner approval selects the authoritative posting identity and prevents duplicate recognition.

## Fixture contract for R4-B

The future fixture must use migration-008 column names (`account_name`, `account_type`, `normal_balance`), complete all mandatory transaction/event fields, prove that equal account codes across different companies succeed, and prove duplicate codes within one company reject. Each negative case must be isolated and fail for the intended SQLSTATE/constraint.

No existing R3 candidate SQL or acceptance fixture was modified for R4-A.
