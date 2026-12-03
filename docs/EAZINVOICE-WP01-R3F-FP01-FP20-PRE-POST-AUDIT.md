# WP01-R3G FP-01–FP-20 Pre/Post Architecture Audit

This audit uses the approved process-stage meanings from `docs/EAZINVOICE-FINANCIAL-POSTING-END-TO-END-ARCHITECTURE-AUDIT.md`, not Unit06 checklist labels. It is source-only; no historical audit, SQL, catalog or ledger execution occurred.

| ID | Approved stage | Evidence | Pre | Post | Verification |
|---|---|---|---|---|---|
| FP-01 | Commercial initiation | `apps/api/src/accounting-service.js` | PARTIAL | PARTIAL | source |
| FP-02 | Trusted identity and explicit company context | `apps/api/src/company-authorization-contract.js` | ALIGNED | ALIGNED | offline/source; live RLS deferred |
| FP-03 | Authorization, permissions and entitlements | `apps/api/src/authorization-contract.js` | PARTIAL | PARTIAL | offline; Batch A2/live privileges deferred |
| FP-04 | Authoritative source | `apps/api/src/accounting-service.js` | PARTIAL | PARTIAL | source mapping gap retained |
| FP-05 | Ownership and original/corrective lineage | A3 Unit04 and accounting service | PARTIAL | PARTIAL | candidate/source; historical execution deferred |
| FP-06 | Eligibility, amount, currency and period | accounting service and period adapters | PARTIAL | PARTIAL | source; catalog deferred |
| FP-07 | Idempotency and concurrency | accounting service and A3 Unit03 | PARTIAL | PARTIAL | offline; two-session test deferred |
| FP-08 | Pending financial event | migration `013_financial_events_accounting_posting.sql` | PARTIAL | PARTIAL | historical/candidate boundary |
| FP-09 | Company journal | accounting service and Unit03 | PARTIAL | PARTIAL | source; operational writer integration deferred |
| FP-10 | Balanced journal lines | accounting service and sync adapter | PARTIAL | PARTIAL | source; PostgreSQL behavior deferred |
| FP-11 | Reciprocal relationship | A3 Units 02/03/06 | PARTIAL | PARTIAL | source candidate; live catalog deferred |
| FP-12 | Derived ledger | `apps/api/src/postgres-financial-sync.js` | PARTIAL | PARTIAL | source; destructive replacement review open |
| FP-13 | Final status and integrity | accounting service and Unit03 triggers | PARTIAL | PARTIAL | exact Unit06 contract improved; live catalog deferred |
| FP-14 | Atomic commit/rollback | PostgreSQL adapters and writers | PARTIAL | PARTIAL | source; live transaction evidence deferred |
| FP-15 | Financial recognition | authority/addendum and services | PARTIAL | PARTIAL | policy/source |
| FP-16 | Balance projections and subledgers | accounting and reporting services | PARTIAL | PARTIAL | source; integrated acceptance deferred |
| FP-17 | Company reporting | `apps/api/src/financial-reporting-service.js` | PARTIAL | PARTIAL | source; live isolation deferred |
| FP-18 | Audit, reconciliation and divergence | Unit04 and reconciliation service | PARTIAL | PARTIAL | offline; historical execution deferred |
| FP-19 | Immutability, correction and reversal | A3 Unit03/08 and service paths | PARTIAL | PARTIAL | candidate/source; live behavior deferred |
| FP-20 | Recovery, duplicate prevention and concurrency | persistence adapters and A3 requirements | DEFERRED | DEFERRED | approved checkpoint required |

The Unit06 correction changes FP-11/FP-13 candidate enforcement evidence only; it does not convert unrelated stages to PASS. Historical implementation, candidate transition and approved target architecture remain distinct.
