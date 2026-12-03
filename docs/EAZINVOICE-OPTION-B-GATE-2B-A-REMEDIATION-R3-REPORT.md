# Gate 2B-A Remediation R3 — User and Company KYC

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R3_CORE_IMPLEMENTED_OFFLINE`

## Dependency decision

R2.3 remains `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R2_3_PARTIAL`; its open credit-adjustment, refund reconciliation, trusted authority and PostgreSQL verification items do not directly prevent isolated KYC candidate implementation. No accounting candidate or approved policy was modified.

## Candidate implementation

- `user-kyc-schema-CANDIDATE-NOT-APPROVED.sql` creates user-owned profiles, versioned submissions and user-bound decision history.
- `company-kyc-schema-CANDIDATE-NOT-APPROVED.sql` creates company-owned profiles, composite `(company_id,business_id)` relationships, versioned submissions and company-bound decisions.
- `kyc-lifecycle-mutators-CANDIDATE-NOT-APPROVED.sql` provides finalization and decision mutators with row locking, explicit authority reference, lifecycle checks, idempotent provider-event uniqueness and revoked `PUBLIC EXECUTE`.

No personal KYC is copied into company KYC; sibling companies cannot share a decision through these keys. The candidate does not provide document storage, RLS activation, provider authenticity or trusted caller authority; those remain R4/operational dependencies. Historical migrations 042/052 remain unchanged and business-scoped historical reconciliation remains R5.

## Evidence classification

The R3 tests are structural/static candidate tests only. They do not prove PostgreSQL compilation, RLS/FORCE RLS, effective privileges, concurrent behavior, provider authenticity, document storage security or historical correctness.

## Acceptance matrix summary

The 53 requested scenarios are classified as follows: ownership and composite-key scenarios are structurally covered; lifecycle, authority-reference and duplicate-event scenarios are candidate/static covered; concurrency and atomicity are source-contract covered but PostgreSQL-deferred; document retrieval/security, historical reconciliation and RLS are deferred; trusted authority and provider authenticity are R4 dependencies; automatic historical mapping is explicitly prohibited.

## Remaining blockers

1. PostgreSQL compilation and live constraint/RLS verification.
2. R4 trusted KYC authority, capability and least-privilege integration.
3. R5 historical ownership audit and reconciliation.
4. Secure document storage/retrieval integration and provider authenticity.
5. Existing 042/052 migration compatibility and operational packaging.

R4 is not authorized or ready for operational execution solely from this offline phase. Stage 3 and migration execution remain NO-GO.
