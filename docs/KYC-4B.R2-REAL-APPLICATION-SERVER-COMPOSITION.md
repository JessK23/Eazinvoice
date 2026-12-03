# KYC-4B.R2 — Real Application-Server Composition

## Result

**PASS — offline composition implemented; runtime acceptance not executed.**

Added `scripts/lib/kyc-http-application-composition.mjs` to compose the existing async application server, authenticated request factory and KYC-4A.1 fixture orchestrator.

## Composition contract

The composition:

1. starts the server through injected `createServerAsync()` in test mode;
2. binds to loopback on an ephemeral port;
3. requires an authenticated request factory and rejects missing bindings;
4. creates the existing eight-case fixture setup through the KYC-4A.1 orchestrator;
5. exposes explicit cleanup and closes the server if any setup step fails.

It does not provision PostgreSQL, create roles, start Docker, connect providers or modify application configuration.

## Tests

`tests/kyc-http-application-composition.test.js`: **3/3 PASS**.

This is an offline composition result only. It does not establish PostgreSQL persistence, restricted-role enforcement or authenticated application-gate acceptance.

## Remaining prerequisites for KYC-4B

- Restore Docker API access independently.
- Supply the real isolated PostgreSQL target and migration/fixture setup under fresh authorization.
- Bind authenticated synthetic sessions to the actual application endpoints.
- Execute all eight HTTP cases and verify cleanup.
