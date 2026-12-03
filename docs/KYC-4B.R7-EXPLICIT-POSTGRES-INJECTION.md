# KYC-4B.R7 — Explicit PostgreSQL Injection

## Result

**PASS — explicit pool injection implemented and tested offline.**

`createServerAsync({ postgresPool })` now establishes an explicit PostgreSQL pool override used by the server’s PostgreSQL helpers and KYC repositories during the server lifetime. The override is cleared when that server closes.

Safety behavior:

- An explicit pool is rejected when ambient `DATABASE_URL` is present by default.
- Incomplete pool objects are rejected.
- The injected pool is not silently replaced by the global pool.
- Existing normal startup behavior is unchanged when `postgresPool` is absent.
- The override is cleared on server close.

## Tests

`tests/postgres-explicit-pool-injection.test.js`: 2/2 PASS.

No database, Docker resource, migration, provider or runtime acceptance was executed.

## Remaining R6/R8 work

The runtime launcher still needs concrete isolated fixture provisioning, authenticated session creation and endpoint scenario mapping. This change removes the database-target ambiguity but does not itself prove the eight HTTP cases.
