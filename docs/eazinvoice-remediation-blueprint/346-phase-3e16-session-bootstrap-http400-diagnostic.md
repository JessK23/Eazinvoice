# Phase 3E.16 — Session Bootstrap HTTP 400 Diagnostic

## Root cause

The failed request reached `POST /__e2e__/session` with HTTP 400 and response body:

```json
{"error":"Existing E2E identities are missing."}
```

The Playwright trace shows the JSON request body was `{}`. `tests/web/expense-postgres-acceptance.spec.js` reads `E2E_ALPHA_EMAIL` and `E2E_BETA_EMAIL`, but the unified launcher did not require or provide those variables. The server therefore used its random-email fallback; the read-only existing-fixture loader could not find the approved identities `usr_0020` and `usr_0021`.

The authentication header was present and the server returned the expected guarded route response. This was an identity-configuration failure, not an authentication bypass or financial failure.

## Correction

Updated `scripts/e2e-postgres-launcher.ps1` to fail closed unless both existing fixture email variables are present. It will no longer permit random identity fallback during a guarded acceptance run.

The approved fixture email values must be supplied in the local PowerShell process or `.env.test.local` without exposing credentials. No application authentication logic or database records were changed.

## Validation

- Trace and response body inspected.
- Server route and existing-fixture loader inspected.
- Launcher inheritance path inspected.
- Launcher now requires `E2E_ALPHA_EMAIL` and `E2E_BETA_EMAIL`.
- Post-failure tenant-scoped baseline passed:
  - Bank ₹17,850
  - Cash ₹500
  - Expenses 0
  - Journals 6
  - Journal lines 13
  - Canonical ownership valid

No Playwright retry or session-creation retry was performed.

## Verdict

**BLOCKED** until the approved existing fixture email values are supplied to the launcher. After that configuration is present, a fresh explicit authorization is required before another write-capable attempt.
