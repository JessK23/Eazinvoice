# Stage 1E — Isolated PostgreSQL Accounting Acceptance Readiness

## Status: BLOCKED — harness preparation only

Stage 1E is not runtime acceptance. No Docker container, PostgreSQL database, migration, provider, production resource or existing database was accessed.

The repository now contains an acceptance composition at `scripts/stage-1e-accounting-acceptance.mjs`, a guarded executable runner at `scripts/stage-1e-accounting-runner.mjs`, and bindings at `scripts/stage-1e-accounting-bindings.mjs`. Existing disposable PostgreSQL lifecycle handlers are reused for provisioning, migration, application startup and cleanup. Accounting-specific fixture, HTTP, independent assertion, and concurrency/rollback handlers are required explicitly from the caller.

The acceptance must exercise the real `createServerAsync() → createApi() → companyDataPlane → PostgreSQL` path with separate setup, global-state and tenant roles. It must independently verify RLS, permissions, rollback, concurrent reversal behavior, company isolation, ledger/reconciliation results and cleanup.

Stage 1E.1C supplies concrete handlers in `scripts/stage-1e-accounting-handlers.mjs` and binds them through `scripts/stage-1e-accounting-bindings.mjs`: synthetic fixtures, authenticated accounting HTTP workflow, independent PostgreSQL assertions, and concurrency/rollback orchestration.

Offline validation is not runtime acceptance. The remaining requirement is a separately authorized execution with real PostgreSQL roles, RLS, transactions, HTTP and cleanup. This harness validates shared PostgreSQL company-scoped RLS; it does not prove physical database-per-company isolation.
