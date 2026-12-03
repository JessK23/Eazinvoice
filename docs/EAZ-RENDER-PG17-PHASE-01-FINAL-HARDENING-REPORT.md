# EazInvoice Render PostgreSQL 17 Phase 1 Final Hardening

## A. Executive status

`EAZ_RENDER_PG17_PHASE_01_OFFLINE_ACCEPTED`

Offline source and test gates pass. Production and Render remain NO-GO pending live PostgreSQL 17, TLS, role, RLS and deployment acceptance.

## B. Corrections

- TLS environment and URL modes are normalized and conflicting or duplicate `sslmode` values fail closed. Render staging and production require `verify-full`, a PEM CA, and `rejectUnauthorized: true`.
- The connection URL passed to `pg.Pool` is canonicalized without TLS query parameters. This prevents the installed parser from replacing the explicit TLS object.
- All three pool configurations are validated before any pool is constructed.
- Render environments refuse repository-local `.env` loading; local/test loading requires explicit EazInvoice classification.
- Database endpoint, database name, role identity, PostgreSQL 17 major version, restricted-role attributes, pool separation and cleanup remain enforced.

## C. Driver investigation

Installed versions: `pg 8.22.0`, `pg-connection-string 2.14.0`. Local source inspection shows `pg` merges parsed `connectionString` settings into client configuration, and `pg-connection-string` can derive insecure SSL settings from URL parameters. The implementation therefore rejects/validates TLS parameters and removes the query before passing the canonical URL plus explicit TLS options. Offline tests verify this normalization; a real TLS handshake, CA chain and hostname remain unverified.

## D. Environment isolation

`loadSecureApiLocalEnv()` imports repository-local values only for `local-development` or `automated-test`. It refuses Render staging/production and does not allow `DATABASE_URL`. Existing process values are never overwritten.

## E. Startup sequencing

Pure validation builds all three sanitized configurations first. Only then are pools constructed and independently identity-verified. Any failure closes created pools and preserves the original sanitized error. No migrations or privileged fallback are introduced.

## F. Test evidence

```text
node --check apps/api/src/postgres-connection-contract.js  PASS
node --check apps/api/src/secure-startup.js                PASS
node --check apps/api/src/local-env-loader.js              PASS
Focused and related offline tests: 33 passed, 0 failed
git diff --check                                          PASS
```

No database-dependent tests were run.

## G. Modified files

- `apps/api/src/postgres-connection-contract.js`
- `apps/api/src/secure-startup.js`
- `apps/api/src/local-env-loader.js`
- `.env.secure-development.example`
- `tests/postgres-connection-contract.test.js`
- `tests/secure-startup-pool-wiring.test.js`
- `tests/secure-local-env-loader.test.js`
- `docs/EAZ-RENDER-PG17-PHASE-01-CORRECTION-REPORT.md`
- `docs/EAZ-RENDER-PG17-PHASE-01-IMPLEMENTATION-REPORT.md`
- this report

Security-critical SHA-256:

```text
apps/api/src/postgres-connection-contract.js  2A27BAC5B4563647426885C07D2995FE1475C477990CAE90AF2552110127F661
apps/api/src/secure-startup.js                 EC17D94B750CA3B9A260D9DA211E12048D7340CB51104579CB8DB4010F076869
apps/api/src/local-env-loader.js               4D41F0A1A7496322EF694101673AE3A9680E86F90B2AEA7236F0AF2FAB061973
tests/postgres-connection-contract.test.js    BED1E12301A40DE71617E0979930DD876F0CBABE1483B0057D15F0387EC539E4
tests/secure-startup-pool-wiring.test.js      ECE447E0530FCDE185CFB6DC8D9A7CFCE88291DC15D32BB4BDAE7EC6BC44ABAF
tests/secure-local-env-loader.test.js         366A0FAADFF345F1DDC8A1C649D9321D84DDD73B14C9952C6BC2D2716148D99D
```

The report checksum should be calculated from the final file bytes by the independent reviewer.

## H. Deferred acceptance

Still required: live PostgreSQL 17 identity and schema checks, Render TLS handshake and certificate-chain/hostname validation, managed-role privilege review, live FORCE RLS/tenant isolation, staging acceptance and deployment authorization.

## I. Recommendation

Accept the Phase 1 source/offline milestone only. Proceed to an independently authorized Render staging capability-verification milestone; do not deploy or start live PostgreSQL in this phase.

No PostgreSQL, Render, Docker, migration, GitHub, deployment, application, or Recovery operation occurred.
