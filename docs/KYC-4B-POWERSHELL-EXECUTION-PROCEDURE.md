# KYC-4B — PowerShell Execution Procedure

## Result

**BLOCKED — no exact safe PowerShell launcher exists yet.**

The repository was inspected without executing Docker, PostgreSQL, migrations, the application server or HTTP acceptance.

## Existing relevant files

- `scripts/lib/kyc-postgres-acceptance-harness.mjs` — legacy Docker/local PostgreSQL KYC harness.
- `scripts/lib/kyc-http-gate-acceptance.mjs` — eight-case HTTP runner, but it requires injected server, request and fixture functions.
- `scripts/lib/kyc-http-gate-fixtures.mjs` — eight-case offline fixture-plan orchestrator.
- `scripts/lib/kyc-http-application-composition.mjs` — offline server composition contract.
- `scripts/lib/kyc-concrete-runtime-binding.mjs` — dependency-binding contract, not a runnable launcher.
- `scripts/kyc-postgres-security-acceptance.mjs` — existing PostgreSQL security runner, but it is not the eight-case authenticated HTTP application-gate launcher.

## Why an exact command cannot safely be provided

There is no repository entry point that simultaneously:

1. provisions a fresh disposable PostgreSQL 17 environment;
2. creates the restricted runtime and broker roles;
3. applies the required migrations;
4. starts the real application with the isolated repository;
5. creates authenticated synthetic sessions;
6. maps all eight HTTP scenarios to actual endpoints;
7. invokes `runHttpGateAcceptance`; and
8. performs complete resource cleanup.

The existing generic harness is insufficient for this purpose and must not be presented as the KYC-4B launcher. Providing a hand-composed PowerShell sequence would risk bypassing the repository’s isolation and cleanup guarantees.

## Docker status

PowerShell previously reported Docker client/server availability, but this Codex session could not access the Docker named pipe. That status was not re-tested here because the requested task was preparation-only.

## No execution performed

- Containers: none created or modified.
- PostgreSQL databases/roles: untouched.
- Migrations: not run.
- Application server: not started.
- HTTP cases: 0/8.
- Providers and production resources: untouched.

## Required next implementation

Create one reviewed repository launcher, for example `scripts/kyc-4b-http-runtime-acceptance.mjs`, that binds the existing concrete runtime module to actual `createServerAsync`, isolated PostgreSQL fixture provisioning, authenticated test sessions and endpoint scenarios. Add offline tests for its command-line mode, protected-target rejection and cleanup before preparing a PowerShell command.

Until that launcher exists and is tested, the correct status is **BLOCKED**, not READY. No runtime retry should be authorized yet.
