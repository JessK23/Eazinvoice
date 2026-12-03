# PostgreSQL architecture reconciliation — 2026-10-31

Status: `STRUCTURAL_INTEGRATION_PARTIAL — SPECIFIC BLOCKERS`

## Confirmed main-project architecture

The main project already contains PostgreSQL state, persistence, core-table synchronization, accounting, entitlement and session modules. `createServerAsync()` selects the authoritative PostgreSQL persistence adapter when `EAZINVOICE_STORAGE=postgres`. Production configuration also requires PostgreSQL storage and `DATABASE_URL`.

The existing guarded PostgreSQL E2E launcher uses this path and verifies `current_database()` and `current_user` before starting the API.

## Reconciliation decision

The `f471` and `f90f` copies of `postgres-state.js`, `postgres-persistence-adapter.js`, `postgres-core-sync.js` and `server.js` differ from the main project. They were not copied wholesale because doing so would overwrite unrelated accounting, tenant and session work. Further reconciliation must be by functional section with focused diffs and tests.

## Role boundaries

The migrations define separate roles:

- `eazinvoice_tenant_runtime`: tenant-scoped runtime role, subject to RLS/FORCE RLS.
- `eazinvoice_provisioner`: narrowly scoped company-provisioning authority.
- `eazinvoice_session_lifecycle`: session registry role; it cannot delete sessions or create users.
- `eazinvoice_bootstrap_owner` / `eazinvoice_session_registry_owner`: non-login ownership roles.

The API must not use the bootstrap PostgreSQL owner or superuser as its runtime role. The acceptance environment must provision credentials separately for the tenant runtime and session lifecycle roles, then verify both connection identities before API startup.

## Current blocker

The session runner now selects `EAZINVOICE_STORAGE=postgres` and separates the connections: `DATABASE_URL` is the disposable tenant-runtime URL, `EAZINVOICE_SESSION_DATABASE_URL` is the restricted session URL, and `EAZINVOICE_E2E_BOOTSTRAP_DATABASE_URL` is used only by the guarded fixture bootstrap. This is structurally aligned but not yet runtime-verified. The PostgreSQL persistence adapter, RLS fixture writes and authoritative audit-event path still require disposable integration evidence.

The runner must not be changed to use the bootstrap superuser as application runtime. The remaining implementation requires a disposable tenant-runtime credential, PostgreSQL-compatible fixture provisioning, and PostgreSQL audit-event wiring. Until those are connected, the runner's core session lifecycle is useful but not full production-path acceptance.

## Safety guard added

`apps/api/src/acceptance-database-config.js` validates that application and session URLs are loopback-only, use the same verified port/database, use distinct expected roles, and contain no query or fragment redirection parameters. `tests/acceptance-database-config.test.js` covers the valid control and invalid host, port, database, role and URL cases.

## Next dependency-ordered work

1. Provision and verify a disposable `eazinvoice_tenant_runtime` login credential without changing committed migrations.
2. Make the guarded fixture bootstrap create users/businesses through the PostgreSQL persistence/provisioning contract, not JSON state.
3. Route business audit events through `eazinvoice_audit_events` in the PostgreSQL acceptance profile.
4. Pass both verified URLs to the API and use the new guard before startup.
5. Re-run tenant isolation, revocation/audit, expiry and outage tests against that single disposable instance.

No existing database, Docker resource, production service or credential was accessed by this review.
