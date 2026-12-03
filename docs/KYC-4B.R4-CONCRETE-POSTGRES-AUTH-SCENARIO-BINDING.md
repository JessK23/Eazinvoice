# KYC-4B.R4 — Concrete PostgreSQL, Authentication and Scenario Binding

## Result

**PASS — offline dependency binding implemented; runtime acceptance not executed.**

Added `scripts/lib/kyc-concrete-runtime-binding.mjs` to make the three R3 dependencies explicit:

1. a disposable PostgreSQL fixture provider with a connection target and cleanup;
2. an authenticated session factory returning a real request function; and
3. a scenario builder mapping synthetic database state to the eight HTTP cases.

The binding passes the explicit isolated target into `createServerAsync`, starts a loopback test server, creates the authenticated request path, delegates scenario definitions to the existing fixture orchestrator and cleans up the server and database fixture on success or failure.

## Tests

`tests/kyc-concrete-runtime-binding.test.js`: **3/3 PASS**.

No Docker, PostgreSQL, roles, migrations, providers or application configuration were accessed.

## Important boundary

This confirms the dependency contract and cleanup behavior only. It does not prove that the actual EazInvoice server, PostgreSQL repository, authentication implementation or endpoint paths are correctly bound. Those must be supplied by the authorized runtime harness after Docker access is restored.

## Next action

Resolve Docker access independently, then perform a fresh KYC-4B authorization and bind real implementations to this contract before executing the eight cases.
