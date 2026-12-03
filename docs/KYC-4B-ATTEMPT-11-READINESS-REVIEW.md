# KYC-4B Attempt 11 Readiness Review

## Result: BLOCKED

Offline lifecycle validation passed, but the acceptance environment is not ready for runtime execution.

## Findings

- The bootstrap now passes separate global-state and tenant pool objects into application startup.
- Ambient `DATABASE_URL` and session-database fallbacks remain rejected in acceptance mode.
- Tenant runtime remains `NOSUPERUSER`, `NOBYPASSRLS`, and is not granted access to `eazinvoice_state_documents`.
- The current provisioner creates `postgres`, `eazinvoice_tenant_runtime`, and `eazinvoice_tenant_broker`; it does **not** create a distinct global-state service role.
- The global-state pool therefore falls back to the setup `postgres` credentials.
- Migration 022 protects `eazinvoice_state_documents` through `eazinvoice_rls_bypass()`, which checks the transaction setting `app.rls_bypass`; the current review does not establish a least-privilege service role and policy path for that access.

Using the setup superuser as the global-state pool would violate the requested role separation, even though it would likely make startup succeed. No privilege broadening was applied.

## Offline validation

Relevant bootstrap, application-stage, entrypoint, cleanup, global-state and architecture tests: **18/18 PASS**.

Syntax checks passed and `git diff --check` passed. No Docker containers, PostgreSQL connections, migrations, providers or production resources were accessed.

## Required correction before Attempt 11

Define and provision a dedicated global-state service role, update the canonical policy/grant path to authorize only that role as intended, and add offline tests proving:

1. The global service role can access only required protected global-state resources.
2. Tenant runtime access remains denied.
3. The service pool cannot be used for tenant operations.
4. All three connection identities target the same disposable database.

Attempt 11 is not ready for authorization until that role/policy contract is implemented and reviewed.

## Company data-plane status

An explicit company data-plane boundary has now been added. It requires a restricted pool, authenticated company context, authorization before transaction creation, and transaction-local company/actor context. Existing financial routes have not all been migrated to this boundary yet; KYC-4B remains blocked until the runtime bootstrap supplies and exercises it.
