# Phase 3E.12B — PostgreSQL E2E Authentication Compatibility Assessment

## Verdict

**EVIDENCE INSUFFICIENT FOR POSTGRESQL-BACKED AUTHENTICATED BROWSER ACCEPTANCE**

The existing architecture is compatible in principle, but the authenticated session endpoint and fixture provisioning were not executed because this phase prohibits database writes and test-user provisioning.

## Baseline

- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging index: empty.
- No source, database, or deployment changes.

## E2E route and security guards

`/__e2e__/session` is protected by all of the expected controls:

- `NODE_ENV=test`.
- Non-production environment.
- `EAZINVOICE_E2E_AUTH=true`.
- Strong local-only secret header.
- Loopback request restriction.
- Server-side session issuance through the normal session store.

The production guard rejects enabling E2E authentication in production. No guard was weakened.

## Storage compatibility findings

The E2E session factory uses normal application authorities: user creation, business lookup, subscription creation, and team membership. Its implementation is not intrinsically JSON-specific. The documented `scripts/e2e-server.mjs`, however, hardcodes isolated JSON storage for the existing Playwright fixture.

A no-write server-start/readiness probe succeeded with:

- `EAZINVOICE_STORAGE=postgres`.
- `eazinvoice_test` configuration.
- Local-only E2E guards enabled.
- Server startup and readiness successful.

This proves configuration/startup compatibility only. It does not prove that `/__e2e__/session` can successfully provision users, businesses, subscriptions, memberships, and sessions in PostgreSQL.

## Why the session endpoint was not invoked

Calling `/__e2e__/session` creates synthetic test identities and persists business, subscription, and membership state. This assessment explicitly prohibits test-user provisioning and database writes. Therefore no session token was requested, no credentials were fabricated, and no browser storage was populated.

## Compatibility classification

**E — Evidence insufficient.**

The safest next step is a separately authorized, disposable PostgreSQL E2E fixture run that uses a uniquely isolated database or a controlled cleanup boundary. It should call the existing guarded endpoint, verify returned session/workspaces, then run the browser flow. It must not use production data or credentials.

The existing JSON Playwright fixture remains suitable for UI-only acceptance, but it cannot be presented as PostgreSQL-backed financial browser acceptance.

## Proposed minimal follow-up

No source change is currently indicated. Reuse the existing E2E route and guards with an explicitly authorized PostgreSQL test fixture configuration. If the endpoint fails under PostgreSQL, isolate the exact persistence contract defect before changing code.

## Safety

No OTP delivery, test-user provisioning, database write, source change, staging, commit, push, or deployment occurred.
