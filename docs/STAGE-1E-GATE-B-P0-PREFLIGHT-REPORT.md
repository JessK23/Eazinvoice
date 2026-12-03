# EazInvoice — Stage 1E Gate B-P0 Preflight Report

## Classification

**PREFLIGHT BLOCKED — do not authorize Gate B yet.**

## Repository

- Root: `C:/Users/Jess/Documents/eazinvoice`
- Branch: `eazinvoice/database-integration`
- HEAD: `276183ef1335572d0b1ed87157dbbf3b1e69509f`
- Worktree: dirty with extensive pre-existing changes; no reset or cleanup performed.

## Proposed command

```powershell
$env:STAGE_1E_RUNTIME_BOOTSTRAP = ".\\scripts\\stage-1e-accounting-runtime-entrypoint.mjs"
$env:STAGE_1E_RUNTIME_AUTHORIZATION = "true"
.\scripts\stage-1e-accounting-acceptance.ps1 -Execute
```

The checked-in launcher currently generates only run ID, database name and container name. It does not put setup/runtime/global-state credentials or a PostgreSQL port into `STAGE_1E_TARGET_JSON`.

## Blocking findings

1. `scripts/stage-1e-accounting-runtime-entrypoint.mjs` constructs `createStage1eAccountingDependencies({ target })` before the provision stage runs. That factory immediately requires `target.setupUser`, `target.setupPassword`, `target.runtimeUser`, `target.runtimePassword`, `target.globalStateUser` and `target.globalStatePassword`. The launcher target does not contain them, so execution fails before disposable provisioning.

2. The same launcher target has no validated host/port. `createRoleSessionFactory` requires a concrete port, while the target is not populated from the provisioner first.

3. `createStage1eRuntimeAsync` explicitly assigns `requestAccounting: dependencies.requestAccounting` and `requestConcurrency: dependencies.requestConcurrency`. With the normal bootstrap dependencies these are `undefined`, overriding the accounting dependency functions and causing `createStage1eBindings` to reject the composition before HTTP execution.

4. Cleanup expects `state.fixture.query.close`, but the fixture binding does not expose the setup query on the returned fixture. Fixture-pool shutdown therefore is not demonstrably wired.

5. The launcher performs only an authorization environment check. It does not independently preflight occupied ports, production/Render configuration, complete target credentials, required handlers or target ownership before invoking Node.

## What the proposed run would create/remove

If repaired and authorized, the workflow should create exactly one uniquely labelled PostgreSQL 17 container and its disposable database, setup/runtime/global-state roles, synthetic Company A/B records, a loopback application listener and temporary pools. Cleanup should stop the application, close all pools, remove only that labelled container and verify absence. No existing or Render resource is authorized.

## Verification performed

- Source inspection: completed.
- Offline Stage 1E/security tests: previously **22/22 PASS**.
- Docker/PostgreSQL/migrations/HTTP: **not executed**.
- Render or production: **not accessed**.

## Required repair before Gate B

Make target identity and provisioned credentials flow through the coordinator before role-pool construction; preserve one authoritative target; retain the real HTTP transports rather than overriding them with `undefined`; expose and close the fixture pool; and add offline tests proving these composition paths. Then rerun the full offline suite and repeat this read-only preflight.
