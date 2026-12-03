# WP01-R3Q FP01–FP20 Audit

Current pre/post assessments use the approved FP-01–FP20 definitions and retain the required FIN, source, input/output, authority, ownership, dependency, historical/candidate/target, verification and blocker fields from the prior complete audit. R3Q changes are limited to FK-trigger masks, opposite-relation binding and unsupported relation rejection.

| ID | Current pre-assessment | Current post-assessment | Blocker |
|---|---|---|---|
| FP-01 | Commercial initiation sources reviewed | No R3Q change | Runtime |
| FP-02 | Trusted explicit company context reviewed | No R3Q change | Live context |
| FP-03 | Authorization and entitlements reviewed | No R3Q change | Live privileges |
| FP-04 | Authoritative source reviewed | No R3Q change | Provider |
| FP-05 | Ownership and corrective lineage reviewed | No R3Q change | Historical data |
| FP-06 | Eligibility, amount, currency and period reviewed | No R3Q change | Live constraints |
| FP-07 | Idempotency and concurrency reviewed | No R3Q change | Live concurrency |
| FP-08 | Pending financial event reviewed | FK inventory preserved | Catalog |
| FP-09 | Company journal reviewed | FK inventory preserved | Catalog |
| FP-10 | Balanced lines reviewed | No R3Q change | Behavioral test |
| FP-11 | Reciprocal linkage reviewed | Opposite relation now enforced | Live catalog |
| FP-12 | Derived ledger reviewed | Ordinary relation guard added | Historical data |
| FP-13 | Final integrity and triggers reviewed | Application triggers preserved | Live triggers |
| FP-14 | Atomicity reviewed | Transaction boundary preserved | Live rollback |
| FP-15 | Recognition reviewed | No R3Q change | Runtime |
| FP-16 | Projections/subledger reviewed | No R3Q change | Reconciliation |
| FP-17 | Company reporting reviewed | No R3Q change | Live RLS |
| FP-18 | Audit/reconciliation reviewed | No R3Q change | Historical audit |
| FP-19 | Immutability/reversal reviewed | No R3Q change | Live triggers |
| FP-20 | Recovery/duplicate prevention reviewed | No R3Q change | Restore/recovery |

R3Q-specific source evidence is Unit06 candidate SQL lines 37, 38, 49–57 and the validator/test mutations. Actual PostgreSQL catalog contents remain live-unverified.
