# EazInvoice — Render PostgreSQL 17 Implementation Blueprint

No implementation is authorized by this document.

## Dependency-ordered changes

| ID | Priority | Files | Proposed change | Tests/acceptance |
|---|---:|---|---|---|
| RENDER-01 | P0 | `secure-startup.js`, `postgres.js`, config docs | Add explicit environment, database, role, session-user and TLS identity contracts; retain legacy isolation. | Offline configuration tests; disposable PG17 identity/TLS checks. |
| RENDER-02 | P0 | `render-predeploy.mjs`, migration runner | Replace ambient migration execution with an explicit migration variable, pinned manifest/checksums and separate release stage. | Manifest mismatch, wrong target and migration failure tests. |
| RENDER-03 | P0 | provisioning docs/scripts, migration authority docs | Define Render-compatible role/ownership provisioning after capability inventory; no universal role. | Read-only Render capability evidence, role/grant acceptance. |
| RENDER-04 | P1 | pool factories and readiness composition | Ensure startup-read, tenant-runtime, global-state, session and audit pools cannot substitute for one another; validate exact identities. | Fake-pool routing and cleanup tests; live role identity tests. |
| RENDER-05 | P1 | TLS/configuration modules and examples | Require verified production TLS and environment-specific endpoint policy. | Invalid TLS/endpoint tests; Render staging TLS test. |
| RENDER-06 | P1 | readiness/health composition | Separate liveness, application, database and security readiness; avoid leaking secrets. | Missing dependency and wrong-role readiness tests. |
| RENDER-07 | P1 | deployment configuration, CI/CD documentation | Add reviewed Render/GitHub deployment contract only after dashboard facts are confirmed. | Staging deploy/release/rollback evidence. |
| RENDER-08 | P2 | tests and acceptance harnesses | Add cross-company, FORCE RLS, capability expiry, transaction cleanup and financial-integrity acceptance. | Disposable PG17 and staging tests. |

## Phase 1 — Configuration and identity

Implement RENDER-01 and RENDER-05 offline first. Define exact expected
database/role per environment, reject wrong endpoints, require TLS in Render,
and preserve explicit legacy-tool contracts. Database access is required only
for live identity and TLS acceptance.

## Phase 2 — Migration authority

Implement RENDER-02. The safest model is a separately authorized migration job
or release stage, not normal application startup. It must verify approved
manifest, checksums, ledger state and target identity before any migration.

## Phase 3 — Role provisioning compatibility

Implement RENDER-03 only after Render capability evidence. Separate controlled
role/ownership operations from database-local DDL. Do not pre-create or alter
shared roles without explicit approval.

## Phase 4 — Secure startup

Implement RENDER-04 and RENDER-06. Startup must require verified specialized
pools and schema-readiness, with no migration, superuser or `DATABASE_URL`
fallback. Failure closes all pools and prevents readiness.

## Phase 5 — Deployment/readiness

Implement RENDER-07 after repository and Render dashboard contracts agree.
Require staging before production, immutable revision evidence, release failure
blocking, and rollback procedures.

## Phase 6 — Acceptance/production readiness

Implement RENDER-08 and complete disposable PG17, Render staging and production-
safe checks. Production remains NO-GO until all gates pass.

## Backward compatibility and rollback

Legacy scripts may retain `DATABASE_URL` only when explicitly invoked with a
target guard. Runtime code must use named pools. Roll back source changes by
reverting the reviewed change set; never roll back security migrations by
blind reset. Database rollback requires a separately approved recovery plan.

## Unresolved decisions

Render role administration, ownership transfers, extension privileges, TLS CA
model, deployment manifest, migration-job permissions and production endpoint
identity all require approval/evidence before implementation.
