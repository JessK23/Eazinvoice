# Consolidated Gate 2B-A Acceptance Matrix

This register consolidates the Phase 2B.1–2B.7 acceptance scopes. Evidence is classified conservatively: draft SQL and reports are structural/design evidence, mocked tests are offline behavioral evidence, and PostgreSQL/RLS/application execution remains deferred.

| Phase scope | Result | Evidence |
|---|---|---|
| 2B.1 identity, parent/company keys, main-company uniqueness | PARTIAL_OFFLINE | Draft SQL + `option-b-phase-2b1.test.js`; live constraints deferred |
| 2B.2 memberships, invitations, entitlement limits | PARTIAL_OFFLINE | Draft SQL + `option-b-phase-2b2.test.js`; atomic DB concurrency deferred |
| 2B.3 company selection, capability binding, replay model | PARTIAL_OFFLINE | Contract + `option-b-phase-2b3.test.js`; cryptographic issuance/revocation deferred |
| 2B.4 accounting ownership/integrity | PARTIAL_OFFLINE | Contract/drafts + `option-b-phase-2b4.test.js`; actual composite constraints absent |
| 2B.5 User/Company KYC separation | PARTIAL_OFFLINE | Contract/drafts + `option-b-phase-2b5.test.js`; 042/052 compatibility unresolved |
| 2B.6 RLS/application integration | PARTIAL_OFFLINE | Draft policy contracts + `option-b-phase-2b6.test.js`; no actual policies/routes |
| 2B.7 corrected candidate track | PARTIAL_OFFLINE | Descriptor + `option-b-phase-2b7.test.js`; candidate SQL incomplete |
| R4.3.2-D canonical ownership compatibility | PARTIAL_OFFLINE | Ownership matrix, guarded candidate SQL, read-only audit candidate and structural tests; live schema/data/RLS validation deferred |

The detailed original matrices are preserved in the Phase 2B.1–2B.7 reports. This independent register does not convert deferred or documented controls into runtime acceptance.
