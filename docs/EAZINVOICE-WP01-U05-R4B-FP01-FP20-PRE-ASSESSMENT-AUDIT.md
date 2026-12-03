# WP01-U05-R4B FP01–FP20 Pre-Assessment Audit

Generated from `EAZINVOICE-WP01-U05-R4B-FP01-FP20-PRE-ASSESSMENT.json` after structural validation.

| ID | Process | FIN | Verification | Assigned checkpoint | Blocker |
|---|---|---|---|---|---|
| FP01 | Commercial initiation | FIN-01, FIN-04 | PARTIAL_OFFLINE | WP01 | no live execution |
| FP02 | Trusted user/business/company context | FIN-02, FIN-03 | PARTIAL_OFFLINE | WP02 | no database |
| FP03 | Authorization, permissions and entitlements | FIN-02, FIN-03, FIN-06 | PARTIAL_OFFLINE | WP02 | no live role test |
| FP04 | Authoritative financial source | FIN-04, FIN-05, FIN-28 | OFFLINE_SOURCE | A3 | no SQL execution |
| FP05 | Ownership, original and corrective lineage | FIN-05, FIN-19, FIN-31 | PARTIAL_OFFLINE | WP05 | audit not authorized |
| FP06 | Eligibility, amount, currency and period | FIN-06, FIN-07, FIN-15 | PARTIAL_OFFLINE | WP04 | no live acceptance |
| FP07 | Idempotency and concurrency | FIN-07, FIN-20, FIN-29 | PARTIAL_OFFLINE | WP04 | no runtime tests |
| FP08 | Pending financial event | FIN-08, FIN-10 | PARTIAL_OFFLINE | A3 | no data test |
| FP09 | Posted event and journal creation | FIN-09, FIN-11 | PARTIAL_OFFLINE | A3 | no SQL execution |
| FP10 | Source-to-journal traceability | FIN-10, FIN-12 | PARTIAL_OFFLINE | A3 | no catalog verification |
| FP11 | Journal balance and posting integrity | FIN-11, FIN-12, FIN-13 | PARTIAL_OFFLINE | A3 | no live test |
| FP12 | Period and posting-date controls | FIN-06, FIN-15, FIN-16 | PARTIAL_OFFLINE | WP04 | no runtime proof |
| FP13 | Final status and integrity | FIN-13, FIN-14 | PARTIAL_OFFLINE | A3 | no SQL execution |
| FP14 | Atomic commit or rollback | FIN-14, FIN-29 | OFFLINE_SOURCE | WP04 | no live verification |
| FP15 | Financial recognition | FIN-15, FIN-28 | PARTIAL_OFFLINE | R4B | source mapping |
| FP16 | Balance projections and subledger | FIN-16, FIN-17 | PARTIAL_OFFLINE | WP02 | no live isolation proof |
| FP17 | Company-scoped reporting | FIN-17, FIN-18 | PARTIAL_OFFLINE | WP02 | no database |
| FP18 | Audit, reconciliation and divergence | FIN-18, FIN-30 | PARTIAL_OFFLINE | WP05 | audit prohibited |
| FP19 | Immutability, correction and reversal | FIN-19, FIN-31, FIN-32 | PARTIAL_OFFLINE | WP05 | no behavioral proof |
| FP20 | Recovery, duplicate prevention and concurrency | FIN-20, FIN-29, FIN-30 | PARTIAL_OFFLINE | WP05/WP04 | no operational test |

This audit is evidence-only. It does not assert deployed PostgreSQL behavior or authorize SQL execution.
