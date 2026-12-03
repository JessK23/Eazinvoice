# KYC-4A — Consolidated KYC Runtime Acceptance Preflight

## Result

**KYC-4A PARTIAL — offline preflight safeguards pass; live runtime execution remains pending.**

No PostgreSQL connection, Docker start, database, role, migration, provider call or application configuration change was performed.

## Consolidated implementation status

| Area | Preflight result |
|---|---|
| KYC foundation and state/evidence logic | Present; existing offline coverage |
| Provider-neutral contract | Present; tested |
| PAN/GSTIN/MCA/Udyam/DigiLocker foundations | Present; disabled by default |
| HTTP gate registry | Exactly 8 canonical cases |
| HTTP runner | Present; requires explicit isolated target and real server callback |
| PostgreSQL HTTP acceptance | Not executed |
| Live provider verification | Not connected |

## Eight-case readiness matrix

The runner registers all eight cases and requires a definition for each:

1. legacy status denial
2. pending-state denial
3. expired-evidence denial
4. invalidated-evidence denial
5. withdrawn-consent denial
6. human-decision denial
7. wrong-company denial
8. automated-provider-verified allow

The case registry is ready, but the repository does not yet provide concrete production-server fixture orchestration for these cases. Offline tests use injected request/definition functions and a fake server; they are not live HTTP or PostgreSQL acceptance.

## Safeguards verified

- Explicit `KYC_ISOLATED_TARGET=true` is required.
- Local-only host validation is enforced.
- Protected databases `eazinvoice`, `eazinvoice_kyc_test` and `eazinvoice_kyc_rls_rehearsal` are rejected.
- Production-like targets and `DATABASE_URL` fallback are rejected.
- Docker provisioning is rejected in external-isolated mode.
- Cluster identity must match the expected cluster.
- Runtime and broker passwords are redacted from returned target metadata.
- Cleanup is invoked on successful and failed runner paths.
- Provider adapters remain disabled; no live provider is used.

## Offline results

Executed relevant runner, target-safety, provider and KYC suites: **38/38 PASS**.

This includes HTTP registry/dispatch, lifecycle cleanup, protected-target rejection, all five adapter foundations and existing KYC orchestration tests. It does not promote any PostgreSQL HTTP case to PASS.

## Unresolved blockers

1. No live isolated PostgreSQL target was supplied or authorized for this read-only preflight.
2. The eight case definitions still need concrete synthetic fixture setup and authenticated requests against a real application server.
3. Restricted runtime/broker roles, migration execution and FORCE RLS behavior must be verified during KYC-4B.

## Proposed KYC-4B setup

After separate authorization: create one disposable PostgreSQL 17 cluster/database and the minimum restricted runtime/broker roles; apply the supported migrations only there; start an isolated application server configured with that target; create synthetic company/user/evidence fixtures; execute all eight actual HTTP cases; then close the server and remove only the newly created disposable resources.

The original local databases and production services remain out of scope.

## Recommended next action

Authorize KYC-4B separately with explicit resource names, role scope, migration scope and cleanup rules. Do not claim consolidated runtime acceptance until all eight cases execute through authenticated HTTP requests backed by the isolated PostgreSQL target.
