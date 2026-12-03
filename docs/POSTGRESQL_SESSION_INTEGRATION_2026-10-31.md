# PostgreSQL Session Integration

Date: 2026-10-31
Branch: `eazinvoice/database-integration`
Scope: session-only integration; accounting and Migration 035 unchanged

## Implementation

- `apps/api/src/session-store.js` now supports an asynchronous `create`, `get` and `revoke` contract.
- PostgreSQL mode uses SHA-256 token hashes in `eazinvoice_authoritative_sessions`.
- `apps/api/src/postgres.js` provides a dedicated `EAZINVOICE_SESSION_DATABASE_URL` adapter.
- `apps/api/src/server.js` awaits all identified session creation and lookup call sites.
- JSON sessions remain available only when the dedicated PostgreSQL session URL is not configured.
- PostgreSQL mode does not fall back to JSON when the adapter is selected.

## Verification

- Syntax checks for session-store, postgres and server: PASS.
- Focused session and identity tests: 9/9 PASS.
- Disposable PostgreSQL 17 adapter test: create, lookup and durable revoke PASS.
- Direct DELETE by `eazinvoice_session_lifecycle`: rejected with PostgreSQL `permission denied`.
- Disposable container removed after testing.

## Limitations

- Full HTTP lifecycle testing remains pending.
- Administrative revocation, outage behavior and expiry require broader runtime acceptance.
- Existing `server.js` contains unrelated uncommitted identity/fixture changes; this package is not ready for a focused commit until the session-only diff is separated from those pre-existing changes.
- JSON mode remains intentionally supported for non-PostgreSQL development; production configuration must explicitly require the PostgreSQL session URL.
