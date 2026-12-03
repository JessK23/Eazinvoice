# KYC-2F.11 — Existing KYC Integration Contract

Status: READY FOR REVIEW — NOT ACTIVATED

## Authorities

1. Authenticated user and selected canonical `businessId` are resolved through existing workspace/identity authorization.
2. Registry-backed `DocumentService` owns KYC document identity and integrity.
3. Existing company KYC fields remain compatibility/read inputs during transition.
4. Manual review remains the current decision authority.
5. Automated decisions may contribute evidence and a proposed decision, but cannot directly activate features.
6. Feature eligibility requires current company verification and independent subscription entitlement.

## Contract

`authenticated request → explicit business authorization → registry/evidence lookup → authorized verification decision → current company KYC state → independent entitlement check → feature access`

Provider callbacks are evidence inputs only. A committed, authorized decision is required before current verification changes.

## Company isolation

Every request must carry one explicit `businessId`. Company A approval cannot satisfy Company B. Same-user ownership and group membership do not permit silent switching or inherited approval.

## Re-evaluation

Historical approval remains immutable. Evidence invalidation changes current eligibility to re-evaluation/pending; it does not rewrite financial records, cancel subscriptions, or automatically restore verification. A new authorized decision is required.

## Current implementation versus required integration

| Contract | Current state |
|---|---|
| Dashboard displays selected-company KYC | Implemented |
| Manual upload/review routes | Implemented |
| Server-side `KYC_VERIFICATION_REQUIRED` gate | Implemented |
| Subscription and KYC evaluated separately | Implemented |
| Automated service connected to API/manual decision authority | Not integrated |
| Post-approval re-evaluation state | Partially implemented; integration pending |

## Product decisions still required

- Exact behavior of paid features while a company is in re-evaluation.
- Whether manual review or automated verification is the final decision authority when results conflict.
- Company-scoped compliance review permissions.
