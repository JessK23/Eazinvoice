# EazInvoice — KYC-2F.27E Live Feature-Gate Integration

## Result

**KYC-2F.27E PARTIAL — live gate call sites accept authoritative PostgreSQL state, but default repository construction and runtime acceptance remain.**

Production automated KYC remains **NO-GO**.

## Implemented

- `evaluatePaidSubscriptionKycState()` is asynchronous and can consume an injected authoritative KYC state repository.
- Paid subscription activation, renewal, downgrade and verified payment activation now await the authoritative gate result.
- When a repository is supplied, eligibility requires the selected company snapshot to match the requested company and to contain:
  - `currentState: verified`;
  - `source: online_provider`;
  - valid current evidence;
  - valid consent;
  - no manual override.
- The PostgreSQL persistence service provides `getCompanyVerificationSnapshot()` using authenticated user and selected business context.
- Legacy company status alone remains insufficient.

## Verification

- Persistence and manual-approval focused tests: **13/13 PASS**.
- Server and persistence syntax checks: PASS.
- `git diff --check`: no whitespace errors.

## Remaining blocker

The default `createServer()` construction does not yet instantiate a PostgreSQL KYC repository automatically. The next integration step must bind the repository to the approved runtime PostgreSQL configuration and prove the behavior in a disposable environment. Until then, the adapter is available but not universally active.

Required runtime cases:

- legacy verified status without authoritative snapshot is denied;
- pending, expired, invalidated and withdrawn-consent snapshots are denied;
- human/manual decision attribution is denied;
- valid automated-provider snapshot is allowed;
- wrong-company and spoofed-company snapshots are denied;
- renewal and activation paths use the same decision.

No database, migration, provider, permission, subscription, or financial record was changed.

## Files changed

- `apps/api/src/server.js`
- `apps/api/src/kyc-persistence-service.js`
- `docs/KYC-2F.27E-LIVE-FEATURE-GATE-INTEGRATION.md`
