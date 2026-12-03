# EazInvoice Render PostgreSQL 17 Phase 2A Independent Offline Verification

Status: `EAZ_RENDER_PG17_PHASE_02A_PARTIAL`

This was a read-only source and offline-test review. No PostgreSQL, Render, Docker, migration, deployment, GitHub, or Recovery operation occurred.

## 1. Inspected contracts

- `apps/api/src/postgres-connection-contract.js`
- `apps/api/src/secure-startup.js`
- `apps/api/src/local-env-loader.js`
- `apps/api/src/postgres-dependency-contract.js`
- `apps/api/src/postgres.js`
- `apps/api/src/global-state-service.js`
- `apps/api/src/company-data-plane.js`
- `apps/api/src/authorization-contract.js`
- `apps/api/src/postgres-test-transaction.js`
- `database/migration-manifest-026-034.json`
- Phase 1 Render security, correction, and hardening reports
- Installed `pg` and `pg-connection-string` sources

## 2. Verification matrix

| Property | Offline source evidence | Status |
|---|---|---|
| Three named pools and roles | `createSecureStartupDependencies()` maps three explicit URLs to three restricted roles | VERIFIED OFFLINE |
| Expected endpoint/database | Pure prevalidation requires explicit host, port and database | VERIFIED OFFLINE |
| Ambient `DATABASE_URL` rejection | Secure startup rejects it before pool construction | VERIFIED OFFLINE |
| Pool substitution prevention | Dependency contract requires distinct injected pools | VERIFIED OFFLINE |
| Render local-env isolation | Loader refuses repository-local files for Render classifications | VERIFIED OFFLINE |
| TLS `verify-full` policy | Contract rejects weaker/ambiguous modes and requires PEM CA | VERIFIED OFFLINE |
| Driver TLS precedence | URL query is removed before `pg.Pool`; explicit TLS object is supplied | VERIFIED OFFLINE |
| Authenticated role/database/version | Identity query checks session/effective role, database and PostgreSQL 17 | VERIFIED OFFLINE |
| Restricted role attributes | Superuser, BYPASSRLS, CREATEDB, CREATEROLE, replication and memberships rejected | VERIFIED OFFLINE |
| Live certificate chain/hostname | Requires real Render handshake | NOT TESTED |
| Live role privileges and ownership | Requires authorized catalog inspection | NOT TESTED |
| Live FORCE RLS and tenant isolation | Requires disposable PostgreSQL acceptance database | NOT TESTED |

## 3. Driver-level TLS assessment

Installed versions are `pg 8.22.0` and `pg-connection-string 2.14.0`. Local dependency source shows that connection-string parsing can create or replace SSL settings, including insecure `rejectUnauthorized` behavior for weaker modes. The implementation rejects duplicate/conflicting URL modes and strips TLS query parameters from the canonical URL before passing an explicit `{ rejectUnauthorized: true, ca, servername }` object to `pg.Pool`.

This proves configuration construction offline, not a successful certificate-chain or hostname-verified handshake against Render.

## 4. Pool identity and isolation

Startup-read, tenant-runtime and global-state pools have distinct environment variables, expected roles and dependency slots. No global-state pool is substituted for tenant runtime. Tenant data-plane callers require explicit company context and capability-backed transaction setup; missing company context fails closed. Transaction-context and connection-cleanup behavior is covered by existing offline tests, but live PostgreSQL RLS remains unverified.

## 5. Role/RLS verification plan

Future authorized inspection must verify, independently per role and database:

- `session_user = current_user` and expected database identity.
- `rolsuper`, `rolbypassrls`, `rolcreatedb`, `rolcreaterole`, `rolreplication`, `rolcanlogin`, `rolinherit`.
- Direct and membership-derived privileges, including PUBLIC ACLs.
- FORCE RLS on every tenant-data table.
- Company A/B positive isolation and negative cross-company access.
- Authorized inter-company payment behavior without unrelated ledger visibility.

No SQL was executed in this review.

## 6. Migration findings

The repository manifest contains the two distinct `006` files and migrations `001`–`044`, with ledger aliases for `032` and `033`. It explicitly excludes candidate migrations `046`–`052`. The manifest does not list migration `053`, despite the Phase 1 approved scope stating `001`–`044` and `053`. This is an unresolved manifest/documentation conflict and must be corrected or explicitly reconciled before migration acceptance. Migration `045` remains absent and is not inferred as authorized.

Future verification must checksum the exact approved files and compare the expected ledger identities, including the `032`/`033` aliases and explicit `053` handling.

## 7. Offline evidence

Commands executed:

```text
node --check apps/api/src/postgres-connection-contract.js       PASS
node --check apps/api/src/secure-startup.js                     PASS
node --check apps/api/src/local-env-loader.js                   PASS
node --test tests/postgres-connection-contract.test.js tests/secure-startup-pool-wiring.test.js tests/secure-local-env-loader.test.js tests/postgres-dependency-contract.test.js tests/postgres-development-preflight.test.js tests/postgres-schema-readiness.test.js
33 passed, 0 failed
git diff --check                                               PASS
```

No database-dependent tests were run. Mocked pool and RLS-adjacent tests are not live PostgreSQL evidence.

## 8. Unresolved blockers

1. Live role attributes, memberships, direct/effective privileges and ownership are unverified.
2. Render CA chain and hostname verification are unverified.
3. Live PostgreSQL 17 capability and migration-ledger state are unverified.
4. FORCE RLS and cross-company isolation require an authorized disposable database test.
5. The approved migration scope and repository manifest disagree about migration 053.

## 9. Proposed Phase 2B scope

Prepare and independently approve one read-only PostgreSQL 17 catalog inspection against the explicitly approved maintenance database, using fixed script checksums and the restricted inspection role. If that passes, separately authorize a fresh disposable acceptance database for migration-manifest, role, FORCE RLS and tenant-isolation validation. No Render deployment or production access should be included in Phase 2B.

## Final assessment

`EAZ_RENDER_PG17_PHASE_02A_PARTIAL`

The source-level architecture is consistent with the stated boundaries and offline evidence passes, but live role, TLS, migration-ledger and tenant-isolation properties remain unverified and the migration manifest discrepancy must be resolved.
