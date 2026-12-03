# Batch A2-R3.2 Architectural Source Reconciliation

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2_ARCHITECTURAL_RECONCILIATION_PARTIAL`

This is a read-only repository and Git investigation. No authoritative SQL, application source, tests, migrations or manifests were modified.

## A. Candidate source recovery

The previously reported omission was an archive omission, not a missing repository file. The authoritative file exists at:

`database/design/option-b-corrected-track/implementation/company-financial-mutators-CANDIDATE-NOT-APPROVED.sql`

SHA-256: `BAD9DF9528F7BC867FE1E78185D58CE0C9A9C9613ED92E588C29DAF5A14D0750`.

Repository search found it referenced by `canonical-ownership-source-catalog.json`, `canonical-ownership-specification-DRAFT.json`, the broad dependency descriptor and existing remediation tests. `git log --all -- <path>` returned no commit history because the file is currently untracked in this checkout; that is a provenance limitation, not evidence of deletion. The source was omitted from the prior 87-entry archive.

## B. Four-resource inventory

| Resource | Authoritative source | Definition/status | Key relationships |
|---|---|---|---|
| `eazinvoice_payment_refund_reservations` | `company-payment-allocation-integrity-CANDIDATE-NOT-APPROVED.sql:7-21` | Candidate table; `id` PK, `company_id` and `payment_id` required, nullable `allocation_id`, idempotency unique | Payment reservation lifecycle; no `business_id` in source |
| `eazinvoice_candidate_allocation_reversals` | `company-financial-mutators-CANDIDATE-NOT-APPROVED.sql:3-8` | Candidate table; `id` PK, company/payment/allocation/invoice required, company idempotency unique | Allocation reversal |
| `eazinvoice_candidate_refund_events` | same file:9-16 | Candidate table; `id` PK, company/payment/reservation required, nullable allocation, provider-event and company idempotency uniques | Refund completion event |
| `eazinvoice_candidate_payment_reversals` | same file:17-22 | Candidate table; `id` PK, company/payment required, company idempotency unique | Payment reversal |

The three mutator-backed definitions were present in the repository but absent from the prior archive. They remain candidate-only and are not approved authoritative financial records.

## C. Historical/candidate model reconciliation

Historical reversals and refunds are defined in migration 017 and synchronized by `apps/api/src/postgres-financial-sync.js:305-337`. Payment allocations are historical migration 038 with company-integrity follow-up in migrations 039–041. Migration 044 covers accounting-integrity reversals/reconciliation.

The candidate resources are supplemental lifecycle records and candidate mutator targets, not replacements for the historical tables. They overlap conceptually and therefore require one coordinated activation model. No second authoritative model should be activated without owner approval.

The mutator source provides allocation reversal, refund completion and payment reversal functions at lines 24–90, but it remains candidate-only and requires trusted caller/capability enforcement.

## D. Vendor-payment persistence trace

- `apps/api/src/store.js:5827-5918` creates vendor payments in the shared `state.payments` collection, assigns `vendorBillId`, validates bill/business/currency, generates payment IDs, posts the event and persists the payment.
- `apps/api/src/postgres-core-sync.js:400-430` writes both `invoice_id` and `vendor_bill_id` to `eazinvoice_payments`.
- `database/migrations/015_vendor_bills_purchase_accounting.sql:44-47` adds `vendor_bill_id` and its index to the shared payments table.
- `apps/api/src/accounting-service.js:655-694` posts vendor-payment events and journals; lines 749-800 post vendor-payment reversals.
- `apps/api/src/store.js:6143-6188` requires the original shared payment to have `vendorBillId` before creating a vendor-payment reversal.
- `apps/api/src/postgres-financial-sync.js:307-337` persists vendor-payment reversals with `original_payment_id`, `vendor_bill_id`, `vendor_id` and `payment_direction`.
- `apps/api/src/store.js:4132-4135` distinguishes customer/vendor direction by `invoiceId` versus `vendorBillId`; `apps/api/src/store.js:4297-4301` prevents mismatched allocation direction.

Conclusion: customer and vendor payments share `eazinvoice_payments`; `vendor_bill_id` is the transaction discriminator in the current source model. The database candidate architecture does not yet provide a complete structural discriminator preventing every incorrect reversal reference. This is an implementation gap requiring coordinated correction, not justification for creating a new vendor-payment table.

## E. Allocation and refund lineage

The source-backed lineage is:

- allocation → payment and invoice through `eazinvoice_payment_allocations`;
- reservation → payment and optional allocation through the reservation candidate;
- refund event → payment, optional allocation, mandatory reservation and optional provider event through the mutator candidate;
- allocation reversal → allocation, payment and invoice through the mutator candidate;
- payment reversal → payment, with allocation effects processed by the candidate mutator.

Unallocated payments are supported by nullable invoice linkage and shared payment storage. Multiple invoice allocations are supported by the allocation table. Pending/uncertain reservations are explicitly represented by reservation status. Exact cross-record structural enforcement remains incomplete because the candidate tables lack canonical `business_id` definitions and the candidate source is not executable/approved.

## F. Confirmed Unit 09 defects

1. The reservation source has no `business_id` (`company-payment-allocation-integrity...sql:7-18`), while Unit 09 requires it before preparation.
2. Unit 09 checks only the PK constraint name and not ordered `pg_constraint.conkey` columns.
3. Unit 02 and Unit 09 define duplicate reservation targets over `(company_id,id,payment_id)` under different names.

These are source defects requiring a later bounded correction; this reconciliation did not modify them.

## G. Architectural decision register

| ID | Issue | Finding/recommendation | Approval |
|---|---|---|---|
| AR-01 | Candidate source omitted from archive | Source exists and is authoritative candidate evidence; include it in future packages | No new architecture approval |
| AR-02 | Shared customer/vendor payments | Existing source uses `eazinvoice_payments` with `vendor_bill_id` discriminator; retain and add structural verification rather than inventing a table | Owner approval only for new enforcement scope |
| AR-03 | Vendor-payment reversal identity | Application checks `vendorBillId`; database composite enforcement is incomplete | Required before activation |
| AR-04 | Candidate `business_id` | Reservation source lacks it; three mutator tables also lack it | Owner approval if source contract changes |
| AR-05 | Duplicate reservation target | Retain one authoritative composite target | Implementation correction, not architectural redesign |
| AR-06 | Candidate versus historical records | Candidate resources are supplemental lifecycle candidates | Activation requires coordinated approval |

## H. Bounded completion plan

1. Correct Unit 09 against the recovered source: prepare ownership columns before verification, add exact PK `conkey` checks, and retain one reservation target.
2. Reconcile Unit 03/Unit 02 targets against shared-payment direction and allocation lineage without reinstating the rejected one-payment/one-invoice FK.
3. Add candidate structural constraints only after all four source definitions and their ownership contracts are reconciled.
4. Run R3.3 historical audits before any business-rule uniqueness activation.
5. Run R3.4 validation/immutability integration.
6. Keep all candidate SQL non-executable until separate approval and live PostgreSQL verification.

## I. Remaining blockers

- Candidate ownership contracts lack source-backed `business_id` columns.
- Candidate structural constraints are incomplete and duplicated across generated/unit SQL.
- Vendor-payment reversal database enforcement is not yet complete.
- Historical/candidate activation sequencing is unresolved.
- No PostgreSQL compilation, catalog verification or live data audit was performed.
- Migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`; Stage 3 remains NO-GO.

## Offline evidence

The applicable offline suite was run with the repository’s existing command and produced **220 passed, 0 failed, 0 skipped, 0 todo**. No tests or source files were modified during this reconciliation.
