# Phase 02B Gate 01 R1 Independent Runner Security Audit

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_01_R1_PARTIAL`

## Scope reviewed

- `scripts/phase-2b-readonly-verifier.mjs`
- `tests/phase-2b-readonly-verifier.test.js`
- `docs/EAZ-RENDER-PG17-PHASE-02B-GATE-01-OFFLINE-REPORT.md`
- `apps/api/src/postgres-connection-contract.js`
- `apps/api/src/secure-startup.js`
- `scripts/accounting-migration-runner.mjs`
- `database/migration-manifest-026-034.json`
- `database/migrations/053_startup_read_role.sql`

## Findings

### Medium — corrected: missing-role acceptance

The runner originally rejected prohibited attributes on returned role rows but did not require every requested role to be present. A missing role could therefore pass the role stage. It now requires an exact role-set match and fails closed.

### Medium — corrected: RLS results were not enforced

The runner collected table RLS metadata but did not reject missing RLS or FORCE RLS. It now rejects any tenant table, excluding the migration ledger, without both flags. Live table classification and policy adequacy remain database-verification requirements.

### Medium — corrected: invalid ledger column

The ledger query requested `migration_sha256`, which is not created by the current migration 053 schema. It now reads only `migration_name`; source-file checksums remain verified against the approved manifest. A live checksum comparison requires an explicitly approved ledger schema that stores hashes or a separate source-evidence comparison.

### Low — remaining: connection lifecycle belongs to caller

The runner accepts an injected client and does not itself create a socket, configure TLS, impose a network timeout, or terminate a client. This is intentional dependency injection, but the live wrapper must own connection timeout, TLS configuration, cancellation, client release and pool shutdown. Those controls are not proven by this runner alone.

## SQL audit

All SQL constants are fixed literals. Parameters are used for role arrays. No dynamic identifiers, interpolation, DDL, DML, grants, function calls with side effects, migration execution, or ledger repair exists in the runner. `BEGIN READ ONLY` precedes inspection queries; success and failure paths issue `ROLLBACK`.

## Security observations

- Target environment, host, port, database, role, TLS mode and CA are validated before the client is used.
- Render production is rejected by the runner; staging requires `verify-full` and PEM CA.
- The runner does not read ambient connection variables or construct alternate connection strings.
- Role attributes and memberships are checked, but actual privileges remain live-unverified.
- Manifest ordering and 032/033 aliases are checked; unexpected or missing ledger entries fail closed.
- Evidence is sanitized and excludes connection credentials and CA contents.
- Injected clients are test-only seams; the production caller must supply a separately verified client and must not treat fake-client results as live evidence.

## Remediation

Modified only the runner and its focused test file. Added exact role-set validation, FORCE RLS enforcement, and corrected the ledger query. No application security architecture, database role, grant, RLS policy, migration, or migration content was changed.

## Offline results

```text
node --check scripts/phase-2b-readonly-verifier.mjs  PASS
node --test tests/phase-2b-readonly-verifier.test.js tests/postgres-connection-contract.test.js tests/secure-startup-pool-wiring.test.js tests/secure-local-env-loader.test.js
19 passed, 0 failed
git diff --check                                      PASS
```

## Live-only requirements

Still unverified: authenticated TLS handshake, certificate chain and hostname, actual role attributes/memberships/effective privileges, database endpoint identity, migration ledger, FORCE RLS/policies, and tenant isolation. Client timeout, cancellation, release and shutdown must be demonstrated by the separately authorized wrapper.

## Recommendation

Do not authorize a live connection using the runner alone. A first read-only connection may be considered only after the execution wrapper is independently reviewed and approved with exact client path, target, role, TLS/CA source, timeout, cleanup and evidence controls.

No PostgreSQL, Render, Docker, migration, deployment, GitHub, credential, or Recovery operation occurred.
