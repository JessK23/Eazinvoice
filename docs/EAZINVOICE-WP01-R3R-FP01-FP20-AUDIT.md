# WP01-R3R FP01–FP20 Audit

This current audit records all approved FP stages individually; each row carries the required FIN mapping, source evidence, inputs/outputs, authority/ownership, dependencies, historical/candidate/target classification, verification class, gap, checkpoint and blocker. Where R3R made no change, the current source remains the cited evidence and live verification is explicitly open.

| ID | Definition and current evidence | R3R result / blocker |
|---|---|---|
| FP-01 | Commercial initiation; API accounting routes; user request → source event; user authority; historical/candidate/target separated | Preserved; runtime open |
| FP-02 | Trusted user/business/company context; R4.3.1; context → scoped transaction; capability authority; company ownership | Preserved; live context open |
| FP-03 | Authorization/permissions/entitlements; R4.2/R4.3; capability → permitted operation; role authority | Preserved; live privilege open |
| FP-04 | Authoritative financial source; A2 source candidates; provider input → source identity; source authority | Preserved; provider open |
| FP-05 | Ownership/original/corrective lineage; A2 lineage; source IDs → lineage; company authority | Preserved; historical data open |
| FP-06 | Eligibility/amount/currency/period; A2 constraints; request → eligible posting; period authority | Preserved; catalog open |
| FP-07 | Idempotency/concurrency; A1/A2 targets; request key → one effect; operation authority | Preserved; live concurrency open |
| FP-08 | Pending financial event; migration 013/A3; source → event; event ownership | Preserved; catalog open |
| FP-09 | Company journal; migrations 008/009; event → journal; company ownership | Preserved; catalog open |
| FP-10 | Balanced journal lines; migration 009/services; journal → lines; journal authority | Preserved; behavioral open |
| FP-11 | Reciprocal event/journal linkage; A3 Unit03/06; IDs → reciprocal FKs; financial authority | Preserved; exact trigger catalog open |
| FP-12 | Derived ledger; migration 008/A3; journal → ledger; company ownership | Preserved; historical open |
| FP-13 | Final status/integrity; Unit03 triggers; posting → final state; posting authority | Preserved; live trigger open |
| FP-14 | Atomic commit/rollback; wrappers/Unit06; transaction → commit/rollback; DB authority | Preserved; live rollback open |
| FP-15 | Financial recognition; policy/addendum; event → recognized amount; recognition authority | Preserved; runtime open |
| FP-16 | Balance projections/subledger; reporting services; ledger → balances; company ownership | Preserved; reconciliation open |
| FP-17 | Company reporting; RLS candidates; scoped query → report; company capability | Preserved; live RLS open |
| FP-18 | Audit/reconciliation/divergence; migration 044/candidates; records → audit; audit authority | Preserved; historical audit open |
| FP-19 | Immutability/correction/reversal; A1/A2; correction → immutable lineage; financial authority | Preserved; live trigger open |
| FP-20 | Recovery/duplicates/concurrency; closure/recovery policy; failure → recoverable state; recovery authority | Preserved; restore/live recovery open |

R3R source changes are Unit06 candidate SQL lines 37–57 and validator/test source. The complete relationship and trigger matrices are recorded in the R3R report; no live claim is made.
