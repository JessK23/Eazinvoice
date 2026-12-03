# KYC-4B.R6 — Executable PostgreSQL and Application Execution Path

## Result

**BLOCKED — concrete runtime target is not wired into application startup.**

R6 inspection found a specific safety-critical gap. The new composition passes `postgresTarget` to `createServerAsync`, but `apps/api/src/server.js` currently ignores that option. When PostgreSQL persistence is enabled, `createServerAsync` calls the global `validatePostgresConnection()` and `createPostgresPersistenceAdapter()` path, which resolves configuration from the normal application environment.

Therefore enabling the PowerShell launcher could risk using the wrong database unless this target-injection contract is implemented and tested first.

## Verified existing path

- PowerShell launcher: plan-only and protected-target guarded.
- Concrete binding module: requires PostgreSQL fixture, session factory and scenario mapping.
- Eight HTTP cases: registered and fixture planned.
- `createServerAsync`: available, but does not consume the explicit isolated target supplied by the composition.
- Existing generic harness: not sufficient for the eight HTTP application-gate run.

## Required correction before enabling `-Execute`

Add a narrowly scoped, explicit PostgreSQL connection/persistence injection option to `createServerAsync` and the persistence adapter path. It must:

1. accept only the isolated target supplied by the KYC runtime binding;
2. reject protected/production targets before connection;
3. avoid changing normal application configuration or `DATABASE_URL` behavior;
4. preserve restricted runtime/broker roles and RLS;
5. include tests proving the server connects to the supplied target rather than ambient configuration; and
6. close the injected pool during server cleanup.

After that, concrete authenticated session creation and endpoint scenario mapping can be bound without ambiguity.

## Execution status

- Docker/PostgreSQL: not executed.
- Migrations: not run.
- HTTP cases: 0/8.
- Existing databases: untouched.
- Providers: untouched.

The PowerShell launcher remains plan-only until this application startup contract is corrected and reviewed.
