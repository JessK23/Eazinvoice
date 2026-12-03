# Stage 1E — PostgreSQL Accounting Acceptance Implementation

## Result

**PARTIAL — offline implementation improved; runtime authorization pending.**

No Docker, PostgreSQL, Render connection, migration execution, application startup, HTTP acceptance, or live provider call was performed.

## Completed in this change

- Added explicit target-scoped PostgreSQL role-session factories in `scripts/stage-1e-accounting-bootstrap.mjs`.
- Each session uses the approved host, port and database and requires an owned target; it does not read ambient `DATABASE_URL`.
- Each query runs in a transaction and applies company/actor context locally.
- Added a canonical runtime entrypoint and fail-closed PowerShell launcher:
  - `scripts/stage-1e-accounting-runtime-entrypoint.mjs`
  - `scripts/stage-1e-accounting-acceptance.ps1`
- Plan-only is the default. Execution requires `-Execute`, `STAGE_1E_RUNTIME_AUTHORIZATION=true`, and an explicit bootstrap path.
- Fixed accounting fixture binding so the run ID is passed into the two-company fixture creator.
- Added offline coverage for owned-target enforcement, independent sessions, explicit connection targeting and canonical identity rejection.
- Added an acceptance-only legacy financial-store guard at the `createApi()` boundary. Prohibited journal, ledger, event, period, opening-balance, reversal, trial-balance and reconciliation methods fail closed when Stage 1E mode enables it.

## Verification

- Focused Stage 1E and legacy-guard tests: **12/12 PASS** in the selected run.
- Node syntax checks: PASS.
- `git diff --check`: PASS (repository line-ending warnings only).

## Remaining blockers

This is not runtime-ready yet. The runner now accepts the real application server's request transport and the application can enable the acceptance-only legacy guard, but PostgreSQL execution is still required to prove the complete path. The following must still be completed or runtime-verified before authorization:

- Independent concurrency transport and guarded-session evidence after server startup.
- Real role/grant/RLS probes; the current bootstrap must not report synthetic role evidence.
- Complete Company A/B identity, membership and accounting fixture persistence.
- Complete committed-state reconciliation, trial-balance and opening-balance assertions.
- Real rollback fault injection and concurrent reversal execution.
- Complete legacy financial-store exclusion coverage for every required route and indirect call.
- A fully composed runtime dependency graph that supplies the application server, migration and owned cleanup handlers.

Therefore Stage 1E remains **BLOCKED for real PostgreSQL acceptance**. The launcher is safe to inspect in plan-only mode, but `-Execute` must not be used until the remaining handlers are bound and verified.
