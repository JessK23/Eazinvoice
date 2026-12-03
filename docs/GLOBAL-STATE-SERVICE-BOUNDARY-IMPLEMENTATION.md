# Global-State Service Boundary

## Result

Implemented and validated offline. KYC-4B runtime acceptance remains not ready and was not executed.

## Root cause

PostgreSQL application startup loaded `eazinvoice_state_documents` through the same persistence path used by the restricted tenant runtime. The tenant role is correctly denied access to that protected global-state table, so startup failed rather than weakening the tenant boundary.

## Boundary implemented

- `createGlobalStateService()` requires an explicitly supplied PostgreSQL pool and the global-state service authorization marker.
- The PostgreSQL persistence adapter now refuses to initialize without that service.
- State load, mutation and save operations use the service-owned pool explicitly.
- The server passes the service dependency into the persistence adapter; no ambient tenant-pool fallback was added.
- PostgreSQL transaction helpers support explicit pool injection while preserving existing callers.

No database roles, grants, RLS policies or production configuration were changed.

## Validation

Focused regression suite: **27/27 PASS**. Syntax checks and `git diff --check` passed. Tests cover explicit authorization, explicit pool ownership, implicit-access rejection, protected-target configuration and the existing architecture contract.

## Bootstrap integration

The KYC-4B bootstrap now creates an independently managed global-state pool from the explicitly provisioned target, constructs the authorized global-state service, and passes it alongside the restricted tenant pool and session adapter to the application factory. Shutdown closes the application, global-state, and fixture pools independently before owned-container cleanup.

## Remaining blocker

Attempt 11 remains **not authorized** and was not run. The bootstrap integration is offline-validated, but no live disposable runtime has yet confirmed the role/grant behavior of the global-state connection. That runtime review is still required before declaring KYC-4B accepted.

The next implementation should update the isolated acceptance bootstrap to supply the global-state service explicitly, while keeping the tenant runtime role restricted. It must not grant tenant access to `eazinvoice_state_documents` or use ambient database configuration.
