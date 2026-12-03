# EazInvoice — Render PostgreSQL 17 Compatibility Audit

## Executive summary

The source is generally PostgreSQL 17-compatible at the SQL and client-library
level, and it is designed to support different endpoints through environment
configuration. However, Render production readiness is not established.

The principal blocker is the deployment migration path: `scripts/render-predeploy.mjs`
loads local environment handling, requires ambient `DATABASE_URL`, and runs
`postgres-check.mjs --migrate` before schema verification (lines 3–38). This is
not reconciled with secure runtime startup, which rejects ambient `DATABASE_URL`
and requires separately named restricted pools. The migration chain also contains
role creation and ownership/security-definer operations that require an approved
Render-compatible authority model.

## Connection architecture

| Boundary | Source evidence | Assessment |
|---|---|---|
| Secure startup-read | `apps/api/src/secure-startup.js:29-79,96-102` | Explicit URL and role identity checks; no superuser; pool cleanup on failure. Database identity and TLS are not fully enforced here. |
| Secure tenant runtime | `secure-startup.js:98-99` | Separate pool and expected role `eazinvoice_tenant_runtime`; live role/RLS verification remains required. |
| Global state | `secure-startup.js:100-106` | Separate `eazinvoice_global_state_service` pool and service. |
| Legacy application pool | `apps/api/src/postgres.js:12-18,62-82` | Uses `DATABASE_URL`; remains available to explicitly invoked legacy tools and can be a secure-startup integration hazard. |
| Session lifecycle | `apps/api/src/postgres.js:20-35` | Separate `EAZINVOICE_SESSION_DATABASE_URL` pool. |
| Per-connection helper | `postgres.js:100-112` and transaction helpers | Supports injected pools and transaction-local context; live role/RLS tests still required. |
| Render predeploy | `scripts/render-predeploy.mjs:25-38` | Uses `DATABASE_URL` and automatically runs migrations. Production authority model unresolved. |

The same code can select different endpoints through configuration, but the
configuration contracts are not yet unified: secure API startup uses named
restricted URLs while legacy migration and persistence tools use `DATABASE_URL`.

## Environment-variable matrix

| Variable | Purpose | Local | Render | Required | Security concern |
|---|---|---|---|---|---|
| `DATABASE_URL` | Legacy application/migration connection | Explicit legacy tools | Render predeploy | Tool-dependent | Must not enter secure API startup; may be privileged in predeploy. |
| `EAZINVOICE_STARTUP_READ_DATABASE_URL` | Startup schema-read pool | Intended | Required for secure startup | Yes | Role/database identity and TLS need live verification. |
| `EAZINVOICE_TENANT_RUNTIME_DATABASE_URL` | Tenant runtime pool | Intended | Required for secure startup | Yes | Must remain FORCE-RLS/capability-bound. |
| `EAZINVOICE_GLOBAL_STATE_DATABASE_URL` | Global-state service pool | Intended | Required for secure startup | Yes | Must not be reused for tenant data. |
| `EAZINVOICE_SESSION_DATABASE_URL` | Session lifecycle pool | Intended | If sessions enabled | Feature-dependent | Separate role and endpoint required. |
| `EAZINVOICE_SECURITY_AUDIT_DATABASE_URL` | Global security audit | Source referenced in audit modules/scripts | If audit enabled | Feature-dependent | Must use dedicated audit boundary. |
| `EAZINVOICE_PROVISIONING_DATABASE_URL` | Provisioning boundary | Source/scripts | If provisioning enabled | Feature-dependent | Must not be exposed as runtime pool. |
| `EAZINVOICE_AUTHORIZER_DATABASE_URL` | Authorization-related tooling | Source scripts | Unknown | Tool-dependent | Must be explicitly scoped and isolated. |
| `BROKER_DATABASE_URL` / `RUNTIME_DATABASE_URL` | Security acceptance harness roles | Test-only scripts | Not established | Test-dependent | Must be local/disposable; no production fallback. |
| `PG*`, `POSTGRES_*`, `EAZINVOICE_POSTGRES_*` | libpq/pg and TLS/timeouts | Process-dependent | Platform-dependent | Varies | Ambient values can redirect or weaken connection behavior. |

The repository contains multiple legacy scripts that require `DATABASE_URL`,
including `scripts/postgres-check.mjs` and verification/synchronization tools.
They must never be run with Render production credentials unless separately
approved for that exact operation.

## Render deployment configuration

No `render.yaml`, Render service manifest or GitHub Actions deployment workflow
was found in the inspected repository paths. Therefore build commands, health
checks, environment bindings, database attachment and deployment-time role
configuration cannot be source-verified.

The only explicit Render deployment hook found is
`scripts/render-predeploy.mjs:25-38`. It requires
`EAZINVOICE_STORAGE=postgres`, requires `DATABASE_URL`, runs migrations and then
runs schema verification. This creates three unresolved risks:

1. Production migration authority is not separated from application runtime.
2. The approved migration set and Render execution privileges are not enforced
   by the predeploy script.
3. A migration failure blocks deployment, but a successful migration gate does
   not prove restricted runtime roles, RLS or tenant isolation.

Render-side settings, SSL mode, database name, role grants and service health
checks were not accessed and remain unverified.

## Role and permission model

| Role/boundary | Source evidence | Render assessment |
|---|---|---|
| `eazinvoice_startup_read` | Migration 053, especially lines 13–30 and 85–94 | Requires pre-provisioning and exact restricted attributes; likely compatible only if Render permits role setup and catalog inspection. |
| `eazinvoice_tenant_runtime` | Migration 032 lines 9–14 and grants/policies later in file | Requires LOGIN, no BYPASSRLS and FORCE RLS; must be verified against managed PostgreSQL permissions. |
| `eazinvoice_tenant_broker` | Migration 032 lines 12–14 and security-definer functions | Specialized capability issuer; not universal runtime. |
| `eazinvoice_bootstrap_owner` / `eazinvoice_provisioner` | Migration 027 lines 6–16 and function ownership lines later | Cluster/database role and ownership operations may exceed managed-service authority. |
| Session/audit/global-state roles | Migrations 034, 035 and 043 | Separate ownership and writer boundaries; must not be collapsed. |
| Candidate accounting/KYC/entitlement roles | Migrations 046–052 | Candidate-only until separately approved; not production assumptions. |

Render-managed database owners commonly have database-local authority but may
not have unrestricted cluster role administration, superuser, BYPASSRLS or
ownership transfer authority. The repository cannot prove that the complete
role chain is executable on Render without Render-side verification. This is a
potential deployment blocker, not a confirmed Render incompatibility.

## Migration and RLS compatibility

The migration chain contains `CREATE ROLE`, `ALTER ... OWNER TO`,
`SECURITY DEFINER`, grants/revokes and RLS/FORCE RLS operations. Examples:

- `database/migrations/027_company_bootstrap_authority.sql:6-16,18-20`
- `database/migrations/032_tenant_authorization_isolated_candidate.sql:5-15,25-26,35-80`
- `database/migrations/034_authoritative_sessions.sql:23-31`
- `database/migrations/035_global_security_audit.sql:37-45`
- `database/migrations/043_global_state_service_role.sql:6-26`
- `database/migrations/053_startup_read_role.sql:13-30,81-94`

The source deliberately uses `FORCE ROW LEVEL SECURITY` on many tenant and
authority tables. No source evidence supports using superuser or BYPASSRLS as
the application runtime. That is a positive security property.

Migration 053 is not a pure read-only migration: it grants CONNECT, revokes and
grants object privileges, inserts its ledger row and requires the role to be
pre-provisioned. It therefore cannot be treated as an ordinary startup check.

The approved migration manifest and whether candidate migrations 046–052 are
excluded from Render deployment require a separate release decision. Automatic
predeploy migration execution is currently a HIGH risk until that authority
model is resolved.

## Tenant isolation

The source architecture separates global state, startup-read, tenant runtime,
broker, session, audit and provisioning pools. Transaction code establishes
company and capability settings transaction-locally in `apps/api/src/postgres.js`
within `withPostgresTransaction()`.

RLS and FORCE RLS are present in the reviewed migrations, and the application
rejects an explicit RLS bypass option in `postgres.js`. However, source-only
review cannot prove Render role attributes, table policies, effective grants,
connection-pool context cleanup or cross-company denial. Inter-company payment
support must not be implemented by broadening ledger visibility.

## Local versus Render differences

The local Windows failure was `WSAEACCES/10013` before PostgreSQL
authentication, with no visible listener. This does not directly establish a
Render compatibility problem: Render PostgreSQL is remote/service-managed and
must not be addressed as `127.0.0.1`.

It does block local live PostgreSQL verification and therefore prevents local
confirmation of role grants, RLS and migration-ledger state. Offline tests and
static checks remain useful but cannot replace live acceptance.

## Test inventory

| Category | Repository command/evidence | Database dependency | Status |
|---|---|---|---|
| Offline Node tests | `npm test` | No, except tests explicitly marked integration | Runnable offline with classification. |
| Syntax checks | `npm run lint` / `npm run build` | No | Static validation. |
| Schema/migration tools | `npm run db:check`, `db:migrate`, `db:verify-schema` | Yes | Blocked without approved disposable DB. |
| Browser E2E | `npm run web:e2e` | Depends on config/test | Review environment before running. |
| Live browser/PostgreSQL | `npm run web:e2e:live`, `npm run web:e2e:postgres` | Yes | Not safe until target isolation is approved. |
| Render predeploy | `npm run deploy:render-predeploy` equivalent script | Yes; writes/migrates | Requires separate deployment authorization. |
| Security/RLS acceptance | `scripts/postgres-security-acceptance.mjs` and related scripts | Yes | Must use disposable target and explicit credentials. |

## Findings

### CRITICAL — none confirmed from source alone

No source-only finding proves production data exposure or an RLS bypass.

### HIGH

1. **Render predeploy uses ambient `DATABASE_URL` and automatically migrates.**
   Evidence: `scripts/render-predeploy.mjs:25-38` and
   `scripts/postgres-check.mjs:226-246`. Impact: deployment may require or use
   a privileged migration identity without a reviewed Render authority model.
   Minimum correction: separate migration authority from runtime, pin the
   approved manifest and require an explicit deployment gate.

2. **Render role provisioning and ownership compatibility is unverified.**
   Evidence: role creation/ownership/security-definer operations in migrations
   027, 032, 034, 035 and 043. Impact: deployment may fail or operators may
   overgrant a managed database role. Minimum correction: perform a Render
   capability inventory and approve a database-local/privileged provisioning
   sequence.

3. **Secure startup does not enforce exact database identity or TLS in source.**
   Evidence: `secure-startup.js:5-26,29-77`; it validates URL syntax, explicit
   credentials and role attributes, but not expected database name, host,
   `session_user`, SSL requirement or owner. Impact: a correctly named role on
   an unintended endpoint could satisfy the current checks. Minimum correction:
   add explicit environment-specific endpoint/database/TLS validation after a
   reviewed contract is approved.

### MEDIUM

1. **Legacy `DATABASE_URL` consumers remain broad.** Evidence:
   `apps/api/src/postgres.js:12-18,62-82` and multiple `scripts/postgres-*.mjs`.
   Impact: wrong-target local or deployment tooling remains possible if invoked
   with unsafe environment inheritance.

2. **No repository Render manifest or staging deployment contract was found.**
   Impact: build, health-check, SSL, secret binding and migration timing remain
   deployment-side unknowns.

3. **TLS is conditional rather than required by the shared pool factory.**
   Evidence: `postgres.js:45-49`. Impact: secure transport depends on environment
   flags and Render configuration rather than one enforced contract.

4. **Live RLS and cross-company acceptance remain unverified.** Source policies
   are positive evidence, but managed-role effective privileges and runtime
   behavior require live disposable/staging testing.

### LOW

1. Documentation and configuration examples describe intended role boundaries,
   but do not constitute Render-side configuration evidence.
2. The local Windows service/listener diagnostic limitation prevents a clean
   local integration workflow until separately repaired.

## Minimum remediation sequence

1. Freeze an approved Render migration manifest and decide whether migrations
   run outside application deploy or through a separately controlled authority.
2. Obtain Render-side read-only capability evidence for roles, database owner,
   extensions, SSL and role/ownership operations.
3. Define exact environment-specific endpoint, database, TLS and role contracts
   for startup-read, tenant runtime, global state and specialized services.
4. Add or verify deployment configuration and health/readiness behavior without
   exposing credentials or falling back to `DATABASE_URL`.
5. Run disposable/staging PostgreSQL 17 acceptance tests for ledger readiness,
   effective grants, FORCE RLS, cross-company denial, transaction cleanup and
   financial integrity.
6. Only after those gates pass, authorize Render staging deployment and then
   separately review production release.

## Final readiness decision

`EAZ_RENDER_PG17_COMPATIBILITY_GAPS_IDENTIFIED`

The codebase is designed to support local and Render PostgreSQL 17 through
configuration, but Render-specific role provisioning, migration authority,
TLS/endpoint enforcement and live RLS behavior remain unresolved. The local
Windows PostgreSQL issue does not invalidate the Render analysis, but it blocks
local live database verification. Production readiness is **NO-GO**.
