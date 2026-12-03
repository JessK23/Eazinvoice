# WP01-R3O FP01–FP20 Current Audit

The approved FP stage definitions and the full pre/post evidence fields are retained from the R3M audit. This R3O audit records the current trigger implementation delta for every stage; line references are to the current Unit06 candidate and the originating Unit03 candidate.

| ID | Pre assessment | Post assessment / current evidence | Blocker |
|---|---|---|---|
| FP-01 | Commercial initiation; API accounting source | No R3O change; source retained | Runtime unverified |
| FP-02 | Trusted context; R4.3.1 | No R3O change; source retained | Live context |
| FP-03 | Authorization/entitlements; R4.2/R4.3 | No R3O change; source retained | Live privileges |
| FP-04 | Financial source; A2 authority | No R3O change; source retained | Provider |
| FP-05 | Ownership/lineage; A2 | No R3O change; source retained | Historical data |
| FP-06 | Eligibility/amount/currency/period | No R3O change; source retained | Live constraints |
| FP-07 | Idempotency/concurrency | No R3O change; source retained | Live concurrency |
| FP-08 | Pending event; migration 013 | Unit06 relationship contract retained | Catalog |
| FP-09 | Company journal; 008/009 | Unit06 relation checks retained | Catalog |
| FP-10 | Balanced lines; 009 | No R3O change | Behavioral test |
| FP-11 | Reciprocal linkage; A3 Unit03/06 | Internal FK trigger assertions added before COMMIT | Live behavior |
| FP-12 | Derived ledger; 008 | Unit06 FK association retained | Historical data |
| FP-13 | Final status/integrity; Unit03 triggers | Application trigger association now checks name/type/deferral | Live trigger |
| FP-14 | Atomic commit/rollback | Unit06 remains atomic and locked | Live rollback |
| FP-15 | Recognition policy | No R3O change | Runtime posting |
| FP-16 | Projections/subledger | No R3O change | Reconciliation |
| FP-17 | Company reporting | No R3O change | Live RLS |
| FP-18 | Audit/reconciliation | No R3O change | Historical audit |
| FP-19 | Immutability/correction | No R3O change | Live triggers |
| FP-20 | Recovery/duplicates/concurrency | No R3O change | Restore/recovery |

Each row retains the R3M pre-implementation inputs, outputs, authority, ownership, dependencies, historical/candidate/target classification and verification limitation. R3O-specific source changes are Unit06 lines 77–84 and lines 48/74–87; actual PostgreSQL catalog behavior remains live-unverified.
