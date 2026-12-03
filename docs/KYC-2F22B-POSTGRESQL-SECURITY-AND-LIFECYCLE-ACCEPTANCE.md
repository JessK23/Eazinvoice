# KYC-2F.22B — PostgreSQL Security and Lifecycle Acceptance

Status: `KYC-2F.22B PARTIAL — FOCUSED SECURITY PASS, CANONICAL OR IDENTITY-RLS BLOCKED`

## Runtime result

The new focused suite executed against a fresh disposable PostgreSQL 17 container using the real KYC persistence service and orchestration layer. Six of six scoped checks passed:

1. PAN orchestration persisted provider/evidence progress.
2. Cross-company case reads were denied.
3. A wrong-company finalization attempt was rejected as unauthorized.
4. Withdrawn consent blocked finalization.
5. Injected provider-event failure rolled back without leaving a provider-event row.
6. Duplicate provider events were idempotently rejected.

The temporary database/container was cleaned up by the harness. No production or guarded accounting database was accessed.

Command:

```text
node scripts/kyc-2f22b-runtime-security-acceptance.mjs
```

## Regression result

The selected KYC regression suites passed: **17/17**. Syntax checks and `git diff --check` passed.

## Files changed

- `scripts/kyc-2f22b-runtime-security-acceptance.mjs`
- `docs/KYC-2F22B-POSTGRESQL-SECURITY-AND-LIFECYCLE-ACCEPTANCE.md`

The existing orchestration and persistence implementation was reused; no migration, production route, Dashboard navigation or provider integration was added.

## Not yet accepted

- Full consent-race and evidence-expiry/invalidation matrix.
- Concurrent finalization/restoration/invalidation scenarios.
- Full D08 rollback checkpoints beyond the provider-event checkpoint exercised here.
- Authentic identity/membership RLS, including suspended or removed members.
- Canonical 45-case runner completion.
- Live Dashboard and provider activation.

The runtime evidence is focused acceptance only. It does not promote D01/D02/D03/D04/D09 or change the last confirmed canonical baseline of `24 PASS / 0 FAIL / 21 BLOCKED`.

Production automated KYC remains `NO-GO`.
