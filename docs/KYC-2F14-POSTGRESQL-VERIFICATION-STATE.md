# KYC-2F.14 — PostgreSQL Verification-State Foundation

Status: implemented in the disposable KYC fixture/service; runtime acceptance remains pending.

## State model

`kyc_verification_cases.state` remains the existing application/case lifecycle. The fixture now also stores `current_verification_state`, `current_verification_reason`, `current_verification_updated_at` and `current_decision_id`. The current projection and pointer are the authoritative current eligibility view for the selected company. `kyc_decisions` remains append-only historical evidence; it is not used alone as a feature gate. Restoration inserts a new historical decision and updates the case pointer; it does not mutate an earlier decision or its `is_current` value.

Allowed current states are: `not_started`, `in_progress`, `pending_review`, `verified`, `rejected`, `exception_review`, and `reevaluation_required`.

## Transitions implemented

- Finalized approved/rejected/exception/pending decisions update the current projection and preserve the inserted decision.
- Invalidation locks the evidence and case in a consistent order, invalidates the evidence, and atomically moves `verified` to `reevaluation_required`.
- Repeated invalidation is rejected as already invalidated.
- `restoreVerified()` requires the current state to be `reevaluation_required`, valid consent, currently eligible evidence, a new decision ID/reason, and a trusted actor. It writes a new immutable approved decision before updating the current projection.
- Provider callbacks do not directly update current verification state.

## Feature-gate relationship

The existing isolated gate already permits only `verified` and independently checks entitlement and selected-company identity. The new persisted projection is exposed by `getCurrentVerificationState()`; live Dashboard/API routes are intentionally not connected in this phase.

## Atomicity and concurrency

Evidence invalidation and current-state transition share one transaction and use the case advisory lock before the case row lock. The remaining full concurrent finalization/invalidation matrix and broader D07/D08/D10 acceptance are intentionally deferred to the next runtime phase.

## Limitations and remaining blockers

- The disposable fixture is not a registered production migration.
- Runtime PostgreSQL acceptance for this new projection, restoration, rollback and cross-company behavior is not yet executed.
- Evidence dependency is currently represented conservatively: invalidating evidence for a verified case triggers re-evaluation. A future evidence-requirements registry may narrow this to mandatory evidence only.
- Live Dashboard/feature-gate integration, provider activation and production retention policy remain disabled.
- Canonical acceptance remains 21 PASS / 0 FAIL / 24 BLOCKED; no cases are promoted by this implementation.

## Files changed

- `database/fixtures/kyc-2c-postgres.sql`
- `apps/api/src/kyc-persistence-service.js`
- `docs/KYC-2F14-POSTGRESQL-VERIFICATION-STATE.md`
