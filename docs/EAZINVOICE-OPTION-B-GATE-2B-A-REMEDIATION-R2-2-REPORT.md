# Gate 2B-A Remediation R2.2 — Financial Integrity Policy Adoption

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R2_2_PARTIAL`

## Scope and integrity

This repository-only phase records the owner-approved FIN-01–FIN-27 policy baseline and updates the isolated candidate financial track. No numbered migration, operational manifest, role, grant, database, service or trust anchor was changed. The migration safety lockout remains fail closed.

## Implemented in the candidate track

- Company-scoped payment allocation remains protected by payment/invoice row locks, currency and lifecycle checks, availability checks, idempotency and atomic projection updates in `database/design/option-b-corrected-track/implementation/company-payment-allocation-integrity-CANDIDATE-NOT-APPROVED.sql`.
- Candidate dependencies and hashes remain recorded in `database/design/option-b-corrected-track-dependencies-DRAFT.json`.
- The policy register is recorded in `docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md`.

## Reconciled gaps

The baseline contains stored invoice projections (`003_core_business_tables.sql`) and separate allocations/refunds/reversals (`038_payment_allocations.sql`, `017_payment_reversals_refunds_settlement.sql`). The source does not yet establish complete reservation, partial allocation-reversal, refund-completion, payment-reversal and trusted-caller contracts. Those mechanisms remain R4/R5-dependent candidate work; no invented SQL was promoted as authoritative.

The approved policy requires pending refund reservations to reduce available value without double counting, preservation of original financial records, exact currency/precision handling, company-level isolation, auditable idempotency, and no automatic historical correction. These are requirements, not claims of live enforcement.

## Test evidence

The new focused offline test covers policy completeness, candidate structural safeguards, candidate hash/exclusion integrity, migration lockout and absence of automatic historical correction. Previous Phase 2B.1–2B.7, Gate 2B-A, R1, R1.1, R2 and R2.1 tests remain required and must continue passing.

## Remaining blockers

1. No live PostgreSQL enforcement or concurrency evidence.
2. Refund reservation, allocation reversal and payment-reversal semantics are not complete enough to claim operational financial completeness.
3. Trusted financial mutator authority, SECURITY DEFINER/search-path/public-execute review remains an R4 dependency.
4. Historical ownership and balance reconciliation remain R5 dependencies.
5. Statutory/GST/accounting validation remains external.

Recommendation: R3 must not be treated as operationally ready from this phase alone; proceed only to separately authorized repository-only follow-up after the incomplete R2 mechanisms are resolved.
