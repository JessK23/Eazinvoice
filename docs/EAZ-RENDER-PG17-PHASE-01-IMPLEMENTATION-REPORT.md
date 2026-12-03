# EazInvoice — Render PostgreSQL 17 Phase 1 Implementation Report

## Status

`EAZ_RENDER_PG17_PHASE_01_PARTIAL`

Correction follow-up: see `EAZ-RENDER-PG17-PHASE-01-CORRECTION-REPORT.md`. This historical baseline remains PARTIAL.

Offline configuration and identity safeguards are implemented and tested. Live
PostgreSQL, Render TLS, managed-role capability and deployment acceptance are
not established and remain NO-GO.

## Baseline

Unrelated working-tree changes were preserved. Only the files listed below
were changed or created for this milestone. No database, Render or production
credential was accessed.

## Files changed/created

- `apps/api/src/postgres-connection-contract.js` — new reusable environment,
  URL, endpoint/TLS and role-identity contract.
- `apps/api/src/secure-startup.js` — integrates explicit environment,
  production TLS requirement and session/effective identity validation.
- `apps/api/src/local-env-loader.js` — allowlists `EAZINVOICE_ENVIRONMENT`.
- `.env.secure-development.example` — documents `EAZINVOICE_ENVIRONMENT=local-development`.
- `tests/secure-startup-pool-wiring.test.js` — updates fake identity evidence.
- `tests/postgres-connection-contract.test.js` — new offline contract tests.

## Implemented behavior

`resolveDatabaseEnvironment()` accepts only `local-development`,
`automated-test`, `render-staging` and `render-production`, using the existing
`EAZINVOICE_ENVIRONMENT`/`EAZINVOICE_ENV` conventions. Unknown classifications
fail closed; `NODE_ENV` alone is not treated as a production database identity.

`validateDatabaseConnectionConfig()` validates PostgreSQL URL syntax, host,
database, credentials, port, production-localhost rejection and insecure
`sslmode` values. Render production additionally requires explicit
`EAZINVOICE_POSTGRES_SSL_REQUIRED=true` before pool creation.

Secure startup continues to reject ambient `DATABASE_URL`, creates distinct
startup-read, tenant-runtime and global-state pools, validates
`session_user = current_user = expected role`, preserves restricted role
checks and closes already-created pools on failure. No fallback or pool
substitution was introduced.

## Preserved behavior

Legacy `DATABASE_URL` tooling was not removed. Migration authority and
`render-predeploy.mjs` were intentionally not changed; those are RENDER-02
work. Tenant transaction context, capability handling, RLS policy and
accounting functionality were not changed.

## Tests and results

Executed offline only:

- Node syntax checks for the new contract and secure startup: PASS.
- `node --test tests/postgres-connection-contract.test.js tests/secure-startup-pool-wiring.test.js`: **7/7 PASS**.
- `git diff --check`: PASS, with unrelated pre-existing line-ending warnings.

Tests cover explicit environment classification, local endpoint rejection in
Render production, insecure TLS mode rejection, session/effective identity
agreement, distinct pool wiring, missing configuration, cleanup after failure
and `DATABASE_URL` fallback rejection.

Not run: PostgreSQL integration, RLS, migration, Render staging, application
startup, browser E2E and production checks.

## Compatibility and limitations

The named pool separation and legacy-tool compatibility are preserved. Existing
tests that construct secure-startup fakes now provide explicit environment and
both identity fields.

The implementation does not claim Render certificate compatibility. Render's
CA, hostname and managed-role capabilities remain UNVERIFIED. The current
pool factory still needs a later reviewed TLS object/CA integration once the
Render certificate contract is known; no speculative CA or hostname was added.

Expected database names and exact Render endpoints remain deployment-specific
inputs and were not invented. Live role memberships, ownership, effective
privileges, migration authority and FORCE RLS remain unverified.

## Deferred work

- RENDER-02: separate migration authority and pin the approved manifest.
- RENDER-03: Render-compatible role provisioning and capability verification.
- RENDER-04: full specialized pool/dependency enforcement.
- RENDER-05 live TLS/endpoint verification.
- RENDER-06: deployment/readiness integration.
- RENDER-07: GitHub/Render deployment contract.
- RENDER-08: disposable PG17 and Render staging acceptance.

## Recommended next milestone

Review this source change set, then perform a separately authorized read-only
capability inventory for the Render staging database or approved disposable
PG17 target. Do not deploy or run migration authority until that evidence is
accepted.

No PostgreSQL, Render, Docker, migration, application, GitHub or deployment
operation occurred.
