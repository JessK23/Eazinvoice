# Financial Posting End-to-End Architecture Audit

Status: `PARTIAL`; this is an offline source audit only.

## Authoritative references inspected

- `docs/architecture.md`
- `docs/technical-architecture.md`
- `docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md`
- `docs/EAZINVOICE-FINANCIAL-POSTING-AUTHORITY-AND-RECOGNITION-ADDENDUM-V1.0.md`
- `docs/STAGE-1C-ACCOUNTING-INTEGRITY.md`
- `docs/STAGE-1D-FINANCIAL-INTEGRITY.md`
- `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A3-R4-B-C2-R2-C-REPORT.md`

No single file was treated as an undiscovered “master plan”; the approved architecture is distributed across these documents and the retained FIN policy set.

## Pre-implementation matrix

| Stage | Source evidence | Status | Verification | Main finding |
|---|---|---|---|---|
| FP-01 initiation | `apps/api/src/accounting-service.js:161-182` and transaction-specific writers | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Multiple source paths create events; source-authority reconciliation remains incomplete. |
| FP-02 identity/company selection | `apps/api/src/company-authorization-contract.js`, `company-data-plane.js` | ALIGNED | OFFLINE_TEST_VERIFIED | Explicit company context is represented; live RLS remains unverified. |
| FP-03 authorization/entitlements | `apps/api/src/authorization-contract.js`, `postgres-capability-broker.js` | PARTIALLY_ALIGNED | OFFLINE_TEST_VERIFIED | Candidate contracts exist; integrated operational acceptance is blocked by Batch A2. |
| FP-04 source identification | `apps/api/src/accounting-service.js:161-182,327-490,878-1093` | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Labels exist, but the authoritative polymorphic mapping is incomplete. |
| FP-05 ownership/lineage | A3 Unit04 and `accounting-service.js` reversal paths | PARTIALLY_ALIGNED | OFFLINE_TEST_VERIFIED | Candidate audits exist; provider-settlement/expense mappings remain unresolved. |
| FP-06 eligibility/period | `apps/api/src/accounting-service.js`, accounting-period adapters | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Validation paths exist; company-specific catalog enforcement is not live-verified. |
| FP-07 idempotency/concurrency | `accounting-service.js`, A3 Unit03 | PARTIALLY_ALIGNED | OFFLINE_TEST_VERIFIED | Idempotency and advisory-lock candidates exist; two-session behavior is unexecuted. |
| FP-08 pending event | `accounting-service.js:207-234`; migration `013...:3-21` | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Historical event schema is business-scoped and has nullable `journal_id`. |
| FP-09 journal creation | `accounting-service.js:236-269` | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Journal is created after event; exact candidate company identity is not present in migration 013 event schema. |
| FP-10 balanced lines | `accounting-service.js:271-304`, `postgres-financial-sync.js:193-214` | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Lines are persisted; full PostgreSQL balance acceptance remains pending. |
| FP-11 reciprocal relationship | A3 Unit02/03 | NOT_ALIGNED | SOURCE_VERIFIED | Candidate requires company-scoped reciprocal keys, but migration 013 event table is business-scoped. Fixture cannot safely be completed without a reviewed schema transition. |
| FP-12 derived ledger | `postgres-financial-sync.js:158-214` | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Derived persistence exists; destructive replacement behavior requires architecture review. |
| FP-13 final posting | `accounting-service.js:308-352` and A3 trigger candidate | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Application finalization exists; candidate trigger/catalog behavior is not live-verified. |
| FP-14 atomicity | accounting writer paths and PostgreSQL adapters | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Application flow is multi-step; complete database transaction proof is absent. |
| FP-15 recognition | financial authority reports and service paths | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Recognition authority is documented but integrated process acceptance remains blocked. |
| FP-16 subledger effects | invoice/payment/accounting service paths | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Effects exist; duplicate/divergence reconciliation remains open. |
| FP-17 reporting | `apps/api/src/financial-reporting-service.js` | PARTIALLY_ALIGNED | SOURCE_VERIFIED | Reporting source exists; live company isolation is unverified. |
| FP-18 audit/reconciliation | A3 Unit04 and `accounting-event-reconciliation.js` | PARTIALLY_ALIGNED | OFFLINE_TEST_VERIFIED | Candidate audits exist; historical execution is prohibited and pending. |
| FP-19 immutability/reversal | A3 Unit03/08 and service reversal paths | PARTIALLY_ALIGNED | OFFLINE_TEST_VERIFIED | Candidate immutability and reversal controls exist; operational writers were not changed. |
| FP-20 recovery/concurrency | A3 concurrency requirements and persistence adapters | BLOCKED_PENDING_OWNER_DECISION | INDEPENDENT_ACCEPTANCE_REQUIRED | Two-session protocol and recovery evidence remain outstanding. |

## Post-implementation audit

The scoped R2-C1 implementation did not replace the placeholder fixture because source inspection found an incompatible historical schema boundary. The Unit05 deferrability correction from R2-C remains preserved. The process remains PARTIAL: the unresolved FP-11 schema transition blocks a truthful executable event-first fixture, and the unresolved FP-04/05 mappings block complete source authority.

## Required next decisions

1. Approve a forward-only schema compatibility design that introduces company-scoped financial-event identity without rewriting migration 013.
2. Resolve provider-settlement and expense source mappings from authoritative application/schema evidence.
3. Only then implement the executable fixture and run it against an authorized disposable PostgreSQL 17 target.
4. Complete Unit05 catalog allowlisting and two-session concurrency acceptance separately.

## R2-C1-R1 correction and post-implementation matrix

The prior FP-11 classification was corrected. Migration 013 is the historical layer; A3 Unit01 introduces `financial_events.company_id`, Unit02 supplies company-scoped unique targets, and Unit03 supplies the exact deferred reciprocal FKs and posted-event trigger. FP-11 is therefore `PARTIALLY_ALIGNED`, not `NOT_ALIGNED`: candidate target preparation is present and the fixture now targets that stage, while live catalog and operational-writer compatibility remain open.

FP-02 is `ALIGNED` at the source-contract level because explicit company selection and company authorization are represented by `apps/api/src/company-authorization-contract.js` and `apps/api/src/company-data-plane.js`; integrated PostgreSQL/RLS evidence remains independently required.

FP-20 is `DEFERRED_TO_APPROVED_CHECKPOINT` rather than `BLOCKED_PENDING_OWNER_DECISION`. The required next checkpoint is operational persistence/concurrency integration: reconcile `postgres-financial-sync.js` with event-first, non-destructive, company-scoped posting and run a bounded two-session PostgreSQL acceptance. No new owner decision is required by this source review.

| Stage | Post-R2-C1 status | Candidate correction | Remaining evidence |
|---|---|---|---|
| FP-01 | PARTIALLY_ALIGNED | Source authority remains in service paths | Complete polymorphic mapping |
| FP-02 | ALIGNED | Company selection/authorization contracts exist | Integrated live RLS |
| FP-03 | PARTIALLY_ALIGNED | Capability contracts exist | Batch A2 closure and live privileges |
| FP-04/05 | PARTIALLY_ALIGNED | Unit04 target audit and fixture source labels | provider_settlement/expense mapping |
| FP-08/09 | PARTIALLY_ALIGNED | Candidate event/company and journal ownership | Operational writer update at Checkpoint 2 |
| FP-10/11/13 | PARTIALLY_ALIGNED | Unit02/03 targets, reciprocal FKs and triggers; executable fixture added | PostgreSQL behavior/catalog |
| FP-14/15/16 | PARTIALLY_ALIGNED | Candidate contracts and financial policy retained | Atomic operational integration |
| FP-17/18/19 | PARTIALLY_ALIGNED | Reporting, audit and immutability candidates retained | Live company isolation and reconciliation |
| FP-20 | DEFERRED_TO_APPROVED_CHECKPOINT | Checkpoint 2 dependency recorded | Two-session concurrency and recovery |
