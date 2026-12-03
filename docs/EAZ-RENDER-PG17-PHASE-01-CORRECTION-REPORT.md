# EazInvoice Render PostgreSQL 17 Phase 1 Correction Report

Status: `EAZ_RENDER_PG17_PHASE_01_CORRECTION_PARTIAL`

This source-only correction removes security-environment inference from `NODE_ENV`, rejects conflicting explicit aliases, requires explicit endpoint/database identity configuration, verifies PostgreSQL 17 from the authenticated identity query, and passes verified TLS options to `pg.Pool` for Render environments. The original Phase 1 `PARTIAL` result remains historical.

## Changes

- `apps/api/src/postgres-connection-contract.js`: explicit environment classification, endpoint/port/database validation, verified TLS-mode/CA requirements, and authenticated database/version checks.
- `apps/api/src/secure-startup.js`: all three pools require explicit endpoint/database settings; pools remain distinct; PostgreSQL 17 and database identity are checked; Render staging/production pools receive `rejectUnauthorized: true` TLS options; cleanup remains fail-closed.
- `.env.secure-development.example`: added explicit endpoint and database placeholders and removed the conflicting legacy environment alias.
- `tests/postgres-connection-contract.test.js`: added environment conflict, NODE_ENV-only, endpoint, TLS, database and server-version cases.
- `tests/secure-startup-pool-wiring.test.js`: updated synthetic identity and endpoint fixtures.

## Security boundaries

Ambient `DATABASE_URL` remains forbidden. No pool substitution, privileged fallback, migration execution, tenant authorization change, RLS change, credential logging, or automatic startup migration was introduced. Render CA material is required but remains unverified against the actual Render certificate arrangement; no CA path or certificate was invented. Live PostgreSQL 17 execution, TLS handshake, certificate chain, hostname verification, role privileges and Render deployment remain deferred.

## Validation

```text
node --check apps/api/src/postgres-connection-contract.js       PASS
node --check apps/api/src/secure-startup.js                     PASS
node --test tests/postgres-connection-contract.test.js tests/secure-startup-pool-wiring.test.js   PASS (8/8)
git diff --check                                             PASS
```

The full offline suite and live acceptance were not run. No PostgreSQL, Render, Docker, migration, GitHub, deployment, or Recovery operation occurred.
