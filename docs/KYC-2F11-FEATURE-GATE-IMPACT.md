# KYC-2F.11 — Feature-Gate Impact

## Existing behavior

`server.js` evaluates company KYC through `evaluatePaidSubscriptionKycState()` and returns `KYC_VERIFICATION_REQUIRED` when applicable. Subscription entitlement is checked independently.

## Required future behavior

- Resolve the selected company before reading KYC or entitlement state.
- Evaluate current verification, not historical approval.
- Keep Company A and Company B decisions independent.
- Preserve subscription checks even when KYC is verified.
- During re-evaluation, fail closed for KYC-dependent activation unless a separately approved product rule says otherwise.
- Provider callbacks must never activate subscriptions or financial entitlements directly.

## Risks

- Legacy company fields and registry references can diverge.
- Mixed PostgreSQL/legacy workspace resolution can select inconsistent context.
- Existing paid checkout behavior is implemented, but automated KYC is not yet connected to it.

## Test plan

Use synthetic companies to verify: A approved/B unverified, A unverified/B approved, unauthorized switching, registry/legacy conflict, manual-versus-automated conflict, independent subscription entitlement, and re-evaluation not treating historical approval as current.
