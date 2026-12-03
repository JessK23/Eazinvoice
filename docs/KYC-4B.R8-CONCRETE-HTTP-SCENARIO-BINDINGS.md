# KYC-4B.R8 — Concrete HTTP Scenario Bindings

## Result

**PASS — concrete endpoint/scenario bindings implemented offline; runtime remains pending.**

Added `scripts/lib/kyc-http-scenario-bindings.mjs` and connected the existing fixture orchestrator to concrete authenticated `POST /subscriptions` requests.

Each case now supplies:

- selected company context;
- authenticated bearer session;
- request body and endpoint;
- expected HTTP outcome; and
- response-payload assertions distinguishing fail-closed `kyc_pending` from authoritative verified access.

The wrong-company case explicitly sends the alternate business ID. Denial cases require `kyc_pending`; the authoritative automated-provider case rejects a pending response.

## Tests

Scenario binding and runner regression tests: **19/19 PASS**.

No Docker, PostgreSQL, migrations, provider calls or live HTTP requests were executed.

## Remaining runtime dependency

The runtime fixture provider must create the corresponding PostgreSQL-backed cases, businesses, consent/evidence/decision records and authenticated session token. The endpoint binding is now concrete, but live execution and cleanup remain unverified until Docker access and fresh KYC-4B authorization are available.
