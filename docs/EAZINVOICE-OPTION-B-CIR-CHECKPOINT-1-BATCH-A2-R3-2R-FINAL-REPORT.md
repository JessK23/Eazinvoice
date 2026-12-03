# Batch A2-R3.2R Final Structural Implementation Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

Repository-only candidate work; no PostgreSQL, SQL, migration, role, grant, RLS,
application or service operation occurred.

## Deliverables

### A — Ownership and financial lineage

Implemented candidate source:
`database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql`

SHA-256: `A2A5B51E2DC65A26B63141D5DFFFA7B2C916266F4DB897853792EBC40AD1CE52`.

It adds `business_id` preparation for all four candidate resources before catalog
checks; restores exact table/constraint/ordered-PK checks; verifies the reservation
target shape, validity, readiness, non-partial status and duplicate-name condition;
and adds candidate allocation/payment/reservation lineage FKs. It also adds a
same-row allocation-nullness guard. PostgreSQL compilation and historical data
compatibility remain unverified.

### B — Shared payment direction

The candidate adds explicit `payment_direction` and `vendor_id` columns, a bounded
direction check, and candidate vendor reversal/refund provenance FKs. It preserves
unallocated customer payments by allowing a null direction during the historical
classification gate. Existing application writers and historical rows must be
mapped before activation; this is not operationally ready.

### C — Provider identity and model reconciliation

The candidate adds a provider namespace and a partial unique provider-event target,
preserving provider-less/manual events. This is a structural candidate, not proof
that the provider namespace contract or historical identities are correct. The
responsibility boundary remains: historical reversal/refund tables represent
existing movements; candidate resources are lifecycle/supporting records only.

## Regression evidence

Focused command:
`node --test tests/option-b-gate-2b-a-batch-a2-r3-2r.test.js tests/option-b-gate-2b-a-batch-a2-r3-2r-structural.test.js`

The applicable suite command remains the repository’s `option-b-phase-2b*`,
`option-b-gate-2b-a*` and `option-b-gate-2b-a-remediation-r1..r4` selection.
The exact final counts are recorded in the completion response and must be checked
against the archived source snapshot. No PostgreSQL behavioral tests were run.

Structural test SHA-256: `8C291BA369977D518C8D12D23124C757B63796DA6707A0A026A07E1FE517B843`.

## Remaining blockers

Historical mapping/population, valid non-partial catalog compilation, payment
direction classification, vendor/source-payment identity, provider namespace
approval, writer compatibility, mutator behavioral defects, R3.3 audits and R3.4
validation remain blocked. Execution remains disabled and Stage 3 remains NO-GO.
