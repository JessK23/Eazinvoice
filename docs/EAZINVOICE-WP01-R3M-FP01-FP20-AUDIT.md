# WP01-R3M FP01–FP20 Audit

Repository-only audit; no database or operational execution.

## Pre-implementation assessments

| ID | Approved stage | Evidence / inputs and outputs | Authority, ownership, dependencies | Classification / gap / blocker |
|---|---|---|---|---|
| FP-01 | Commercial initiation | API accounting routes; invoice/payment inputs and pending event output | User/company authority; precedes FP-02 | Candidate evidence; runtime unverified |
| FP-02 | Trusted user, business and explicit company context | R4.3.1 context candidates; user/business/company inputs | Capability authority; company-owned | Candidate only; live identity unverified |
| FP-03 | Authorization, permissions and entitlements | R4.2/R4.3 candidates; capability and plan inputs | Role/capability authority | Candidate only; live privileges unverified |
| FP-04 | Authoritative financial source | A2-R3.2R source-authority candidates; provider/source input | Source authority | Candidate only; provider integration unverified |
| FP-05 | Ownership, original and corrective lineage | A2 financial candidates; source and reversal IDs | Company ownership | Candidate only; historical lineage unverified |
| FP-06 | Eligibility, amount, currency and period | A2 allocation/payment candidates | Company/open-period authority | Candidate only; deployed constraints unverified |
| FP-07 | Idempotency and concurrency | A1/A2 unique targets and locks | Operation authority | Candidate only; concurrency live-unverified |
| FP-08 | Pending financial event | migration 013 and A3 event candidate | Financial event authority | Historical plus candidate; catalog unverified |
| FP-09 | Company journal | migrations 008/009 and A3 journal candidate | Company-owned journal | Historical/candidate; live schema unverified |
| FP-10 | Balanced journal lines | migration 009 and accounting service | Journal authority | Historical evidence; behavioral acceptance pending |
| FP-11 | Reciprocal event/journal linkage | A3 reciprocal FKs and Unit06 | Financial event/journal ownership | Candidate; Unit06 live-unverified |
| FP-12 | Derived ledger | migration 008 and A3 ledger FKs | Company ledger authority | Candidate compatibility; historical data blocker |
| FP-13 | Final status and integrity | A3 posted-event triggers | Posting authority | Trigger requirements incomplete; R3N blocker |
| FP-14 | Atomic commit or rollback | transaction wrappers and candidate fixtures | Database transaction authority | Offline contract; live behavior unverified |
| FP-15 | Financial recognition | posting policy and financial-event candidates | Recognition authority | Candidate-only; policy execution unverified |
| FP-16 | Balance projections and subledger | reporting/accounting services | Company-owned balances | Source evidence; live reconciliation pending |
| FP-17 | Company-scoped reporting | reporting service and RLS candidates | Company capability | Candidate-only; RLS live-unverified |
| FP-18 | Audit, reconciliation and divergence | migration 044 and reconciliation candidates | Audit authority | Historical/candidate; data audit not run |
| FP-19 | Immutability, correction and reversal | A1 immutability and A2 reversal candidates | Financial authority | Candidate-only; deployed trigger unverified |
| FP-20 | Recovery, duplicate prevention and concurrency | closure register, idempotency candidates and recovery policy | Recovery authority | Offline evidence; restore/live recovery pending |

## Post-implementation assessments

| ID | Current result | Changed source / verification | Remaining gap or blocker |
|---|---|---|---|
| FP-01 | PASS offline | API evidence retained; no implementation change | Runtime unverified |
| FP-02 | PASS offline | R4.3.1 candidate retained | Live context binding |
| FP-03 | PASS offline | R4.2/R4.3 candidates retained | Live role/effective privilege check |
| FP-04 | PASS offline | Source-authority candidate retained | Provider behavior |
| FP-05 | PASS offline | A2 lineage candidates retained | Historical data |
| FP-06 | PASS offline | Amount/currency/period candidates retained | Live constraints |
| FP-07 | PASS offline | Unique/locking candidates retained | Concurrent live test |
| FP-08 | PASS offline | Unit06 source comparison strengthened | Catalog verification |
| FP-09 | PASS offline | Unit06 source comparison strengthened | Catalog verification |
| FP-10 | PARTIAL | Existing journal evidence retained | Behavioral test |
| FP-11 | PASS offline | Twenty identities matched to rows | Live FK state |
| FP-12 | PASS offline | Relation-specific type map added | Historical data |
| FP-13 | PARTIAL | Trigger requirements intentionally deferred | R3N |
| FP-14 | PASS offline | Transaction/phase checks retained | Live rollback |
| FP-15 | PASS offline | Policy/source evidence retained | Runtime posting |
| FP-16 | PARTIAL | Source evidence retained | Reconciliation execution |
| FP-17 | PARTIAL | Candidate RLS retained | Live RLS |
| FP-18 | PARTIAL | Read-only audit sources retained | Historical audit |
| FP-19 | PARTIAL | Candidate immutability retained | Live trigger |
| FP-20 | PARTIAL | Closure/recovery evidence retained | Restore/recovery |

R3M-specific offline corrections are complete. The assignment remains PARTIAL because trigger contract completion is explicitly deferred to R3N and live catalog/data verification is not authorized.
