# R4.3.2-D source review package

This package is an inventory of repository-local, non-sensitive source evidence. The referenced files remain in their canonical locations; no credentials, dumps, customer records, KYC documents or private keys are included.

- Candidate schema/ownership SQL: `database/design/option-b-corrected-track/implementation/canonical-company-schema-CANDIDATE-NOT-APPROVED.sql`, `canonical-membership-schema-CANDIDATE-NOT-APPROVED.sql`, `canonical-ownership-compatibility-CANDIDATE-NOT-APPROVED.sql`
- Financial ownership/integrity SQL: `company-accounting-ownership-CANDIDATE-NOT-APPROVED.sql`, `company-financial-constraints-CANDIDATE-NOT-APPROVED.sql`, `company-payment-allocation-integrity-CANDIDATE-NOT-APPROVED.sql`, `company-financial-mutators-CANDIDATE-NOT-APPROVED.sql`, `company-refund-reversal-integrity-CANDIDATE-NOT-APPROVED.sql`
- KYC SQL: `user-kyc-schema-CANDIDATE-NOT-APPROVED.sql`, `company-kyc-schema-CANDIDATE-NOT-APPROVED.sql`, `kyc-lifecycle-mutators-CANDIDATE-NOT-APPROVED.sql`
- Capability/context SQL: `trusted-capability-foundation-CANDIDATE-NOT-APPROVED.sql`, `transaction-authorization-context-CANDIDATE-NOT-APPROVED.sql`
- RLS/privilege SQL: `restricted-runtime-privileges-CANDIDATE-NOT-APPROVED.sql`, `company-rls-enforcement-CANDIDATE-NOT-APPROVED.sql`, `complete-rls-policy-candidates-CANDIDATE-NOT-APPROVED.sql`
- Historical audit SQL: `historical-company-ownership-audit-CANDIDATE-NOT-APPROVED.sql`
- Dependency graph: `database/design/option-b-corrected-track-dependencies-DRAFT.json`
- Tests: `tests/option-b-gate-2b-a-remediation-r4-3-2.test.js`, `tests/option-b-gate-2b-a-remediation-r4-3-2-d.test.js`
- Application transaction boundary: `apps/api/src/trusted-authorized-transaction.mjs`
- Matrix: `docs/EAZINVOICE-OPTION-B-CANONICAL-OWNERSHIP-COMPATIBILITY-MATRIX.md`

All artifacts remain candidate/design-only and outside executable migration discovery.
