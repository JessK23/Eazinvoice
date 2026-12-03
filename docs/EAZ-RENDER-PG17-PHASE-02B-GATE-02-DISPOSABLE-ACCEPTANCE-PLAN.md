# EazInvoice Phase 02B Gate 02 Disposable PostgreSQL 17 Acceptance Plan

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_PREP_ACCEPTED`

This is a preparation-only package. No PostgreSQL, Docker, Render, migration, role, credential, deployment, GitHub, or Recovery operation was performed.

## 1. Required disposable environment

- PostgreSQL major version: 17.x.
- Host: `127.0.0.1` only.
- Dedicated disposable instance or isolated cluster, not shared with existing EazInvoice databases.
- Fresh database name generated for the run, for example `eazinvoice_gate02_<runid>`; never `eazinvoice`, `eazinvoice_test`, any recovery database, or a Render database.
- Dedicated disposable port or explicitly verified local port.
- Evidence root unique to the run and outside database fixtures.
- No production or staging credentials.

The operator must record the instance owner, port, database, container/volume identity if applicable, and cleanup authority before any state-changing command.

## 2. Mandatory target gate

Before provisioning, the operator must verify the target is localhost-only, fresh, uniquely named, and absent from the protected/existing database denylist. Any endpoint other than `127.0.0.1`, any Render hostname, any protected database name, or an existing database is an immediate STOP.

Example approval-bound variables, not executed:

```powershell
$env:EAZ_GATE02_RUN_ID = 'unique-run-id'
$env:EAZ_GATE02_HOST = '127.0.0.1'
$env:EAZ_GATE02_PORT = '55441'
$env:EAZ_GATE02_DATABASE = "eazinvoice_gate02_$env:EAZ_GATE02_RUN_ID"
```

No password is placed in command lines, scripts, logs, or evidence.

## 3. Provisioning sequence

This sequence requires separate approval before each state-changing phase:

1. Create an isolated PostgreSQL 17 instance/database using an operator-approved disposable mechanism.
2. Verify server version, loopback endpoint, fresh database identity and ownership.
3. Create only the minimum disposable roles: a controlled migration authority, `eazinvoice_startup_read`, `eazinvoice_tenant_runtime`, `eazinvoice_global_state_service`, and any roles explicitly required by the approved migration manifest. No shared-cluster role reuse is assumed.
4. Verify all roles are non-superuser, non-BYPASSRLS, non-CREATEDB, non-CREATEROLE, and have only approved memberships.
5. Execute the approved manifest 001–044 and 053 through the controlled migration executor. Migration 053 requires `eazinvoice_startup_read` to be pre-provisioned and does not authorize the startup-read role to execute migrations.
6. Verify the ledger and schema. Do not repair discrepancies automatically.
7. Run read-only Gate 01 verification using the approved runner.
8. Run the separately authorized Company A/B state-changing isolation suite.
9. Capture evidence, stop the instance, and clean only resources created by this run after review approval.

## 4. Role and privilege gates

The migration authority is temporary and disposable. It may own/create required schema objects only within the disposable database and must not be granted cluster-wide authority beyond what the approved migration sequence requires. Startup-read must be LOGIN/NOINHERIT/NOREPLICATION without prohibited attributes, memberships, writes, sequence privileges, or function execution. Tenant runtime must be checked live for no SUPERUSER/BYPASSRLS and must be tested only through company authorization and FORCE RLS. Global-state service remains separate.

## 5. Read-only verification

Run the approved Phase 2B runner with an exact approved target, role, CA source, timeout, evidence directory, and source hashes. Verify PostgreSQL 17, `current_database()`, endpoint, `session_user`, `current_user`, role attributes/memberships, ACLs, RLS/FORCE RLS, policies, and ordered migration ledger. Any mismatch is a failed gate; no repair is permitted.

Expected result: sanitized PASS evidence containing no passwords, URLs with credentials, certificate contents, tenant records, or financial values.

## 6. Company isolation suite

State-changing tests require separate authorization and unique fixture data:

- Company A authorized read/write succeeds only for A.
- Company B authorized read/write succeeds only for B.
- A context cannot read or mutate B records.
- Missing, expired, or mismatched capability fails before tenant SQL.
- A connection reused after Company A is reset before Company B.
- Authorized inter-company payment succeeds only through its explicit workflow and does not expose unrelated ledgers.
- Commit/rollback/error paths release or destroy clients without stale context.

These tests must use transaction-local context and live PostgreSQL RLS/FORCE RLS. Mocked tests cannot substitute for this gate.

## 7. Required negative cases

Each case uses a fresh disposable fixture and must fail closed without repair:

| Case | Expected result |
|---|---|
| Wrong database identity | preflight rejects before inspection |
| Unexpected role privilege | role gate rejects |
| Missing FORCE RLS | RLS gate rejects |
| Manifest checksum mismatch | plan/authorization rejects |
| Missing/unexpected ledger entry | ledger gate rejects |
| Query timeout | client is not reused; evidence records timeout |
| Cancellation | rollback attempted; uncertain client destroyed |
| Cleanup failure | original failure preserved; run incomplete |
| Startup-read migration attempt | permission denied/fail closed |

Fixture creation or cleanup failures are not counted as security rejections.

## 8. Evidence and cleanup

Evidence is JSON with run ID, target metadata, source hashes, stage, check ID, status, sanitized error code/message, exit code and cleanup status. Secrets, full connection strings, CA material, tenant identifiers and financial data are prohibited. Cleanup is bounded to resources created by the run, requires an explicit ownership marker, and must preserve failed/inaccessible evidence for review. No broad deletion or ownership recovery is permitted.

## 9. Stop conditions

STOP on any target ambiguity, existing database match, non-loopback endpoint, wrong PostgreSQL major version, authentication fallback, role collision, prohibited privilege, TLS failure, checksum mismatch, migration mismatch, RLS/FORCE RLS failure, stale context, unexpected SQL, cleanup scope uncertainty, or request to access Render, production, recovery, or shared databases.

## 10. Authorization gates

Separate approvals are required for:

1. Creating the disposable PostgreSQL 17 instance/database.
2. Creating disposable roles and grants.
3. Executing migrations 001–044 and 053.
4. Running read-only Gate 01 verification.
5. Running state-changing Company A/B isolation tests.
6. Cleaning up the disposable resources.

No gate authorizes Render, production, existing EazInvoice, or Recovery access.

## Final readiness

The package is ready for independent review and separate authorization. It must not be executed as part of this preparation milestone.
