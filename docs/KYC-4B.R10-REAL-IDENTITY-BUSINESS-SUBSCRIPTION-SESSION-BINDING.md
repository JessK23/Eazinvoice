# KYC-4B.R10 — Real Identity, Business, Subscription and Session Binding

## Result

**PASS — supported guarded E2E session path bound offline; runtime remains pending.**

The repository’s supported provisioning path is `POST /__e2e__/session`, exposed only when guarded test authentication is enabled. It creates the existing E2E identity/business/membership fixture and returns authenticated sessions. Added `scripts/lib/kyc-e2e-session-binding.mjs` to require the guarded endpoint, strong test secret, successful HTTP 201 and returned fixture identity before producing an authenticated request function.

This avoids creating identities through direct production-style APIs and does not accept client-supplied tokens or user IDs as authentication authority.

## Tests

Session binding tests: **3/3 PASS**.

## Remaining runtime prerequisites

- Start the isolated application with `NODE_ENV=test`, `EAZINVOICE_ENV=test`, `EAZINVOICE_E2E_AUTH=true` and a fresh strong test secret.
- Supply the isolated PostgreSQL pool and guarded session database required by the existing E2E server.
- Invoke the eight KYC scenarios against the returned authenticated session.
- Verify subscription responses and PostgreSQL authoritative state, then perform owned cleanup.

No Docker, PostgreSQL, migrations, providers or live HTTP requests were executed in this phase.
