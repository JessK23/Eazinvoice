# Phase 3E.16E — Guarded PostgreSQL Playwright Acceptance Runner

## Verdict

**POSTGRESQL PLAYWRIGHT RUNNER READY — LIVE ACCEPTANCE PENDING**

This phase changed test infrastructure only. The existing JSON Playwright runner remains unchanged. No financial database writes, fixture changes, migrations, RLS changes, commit, push, or deployment were performed.

## Root cause

The existing `scripts/e2e-server.mjs` deliberately sets `EAZINVOICE_STORAGE=json`, clears `DATABASE_URL`, and creates a temporary JSON data directory. It is unsuitable for PostgreSQL financial acceptance.

## New PostgreSQL profile

Added:

- `scripts/e2e-postgres-server.mjs`
- `playwright.postgres.config.js`
- `tests/web/expense-postgres-acceptance.spec.js`
- npm script: `web:e2e:postgres`

The new launcher explicitly loads `.env.test.local`, forces PostgreSQL storage, requires `eazinvoice_test` and `eazinvoice_test_runtime`, probes the actual PostgreSQL identity before starting the API, rejects JSON fallback, and requires an explicit positive `EAZINVOICE_WRITE_CEILING`.

The launcher also requires an explicit local E2E authentication secret. Secrets are supplied by the test environment and are not embedded in source code.

## Guarded write integration

The server passes a fresh test-only write-footprint guard factory into the real PostgreSQL persistence adapter. The guard is restricted to the `phase-3e16-api` internal caller, test database, test role, and supplied numeric ceiling. Existing transaction code performs the pre-commit ceiling check and rollback on violation.

The browser acceptance spec is sequential, non-retrying, and intentionally skipped in this infrastructure phase. Its later authorized run will use the returned Expense ID for the reversal and will attempt exactly one cash rejection.

## Fail-closed behavior

Startup rejects missing `.env.test.local`, missing database URL, wrong database, wrong role, missing ceiling, missing authentication secret, and PostgreSQL identity mismatch. It does not modify RLS policies, grants, or production configuration.

## Verification

- Node syntax checks: passed.
- `git diff --check`: passed.
- Guarded server startup: passed on an alternate local test port with verified target `eazinvoice_test/eazinvoice_test_runtime` and a supplied ceiling.
- Existing JSON runner: unchanged.
- Live Expense workflow: not executed.

## Remaining limitation

The numeric ceiling is intentionally required as an explicit environment input; this phase does not invent or derive an acceptance budget. The next execution phase must supply the approved ceiling from the existing write-budget evidence and verify it before any mutation.
