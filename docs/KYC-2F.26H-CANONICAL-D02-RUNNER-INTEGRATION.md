# KYC-2F.26H — Canonical D02 Runner Integration

## Result

**KYC-2F.26H BLOCKED — isolated execution resource requires renewed authorization.**

## Runner findings

Canonical entry point:

```text
scripts/kyc-postgres-security-acceptance.mjs
```

Current behavior:

- Generates Docker container and role credentials internally.
- Hardcodes the Docker container database target as `kyc2c`.
- Creates a new container rather than accepting an explicit isolated connection.
- Uses Docker `run`, `exec`, `cp` and `rm` directly.
- Also invokes the shared harness, whose default behavior is Docker-based; its local mode targets the retained `eazinvoice_kyc_test` database, not the cleaned KYC-2F.26G cluster.
- Does not currently support an explicit isolated PostgreSQL host/port/database/runtime/broker configuration.

## Read-only validation

- Runner source inspection: PASS.
- Protected database fallback analysis: PASS — no execution attempted.
- Existing Docker availability: previously confirmed available only after user activation; the prior isolated cluster was removed.
- Canonical D02 execution: NOT RUN.
- No `DATABASE_URL`, application configuration or protected database was changed.

The existing runner cannot be safely executed for this phase without either creating a new isolated PostgreSQL environment or adding and validating an explicit-target adapter. KYC-2F.26H explicitly does not authorize creation of another environment.

## Required minimal adapter design

The runner should later accept test-only configuration such as:

- isolated host, port and database;
- setup/admin connection supplied out-of-band;
- restricted runtime credentials;
- broker credentials where required.

It must reject protected database names, fail closed when configuration is absent, verify cluster/database identity before writes, redact credentials, and never fall back to `DATABASE_URL`.

Default Docker behavior should remain unchanged until the explicit-target mode is independently tested.

## Official acceptance status

- Direct isolated D02 evidence from KYC-2F.26G: 10/10 PASS.
- Canonical D02 runner: **not executed**.
- Official D02 acceptance: **pending**.
- Previous identity baseline remains **9 PASS / 0 FAIL / 2 BLOCKED**.

## Additional authorization required

Authorize one of the following before execution:

1. Recreate one isolated PostgreSQL 17 cluster/container, synthetic database and the two approved roles; or
2. Approve implementation and execution of an explicit-target runner adapter against a newly supplied isolated connection.

No new resource was created in this phase.

## Safety confirmation

No databases, roles, privileges, application configuration, migrations or protected resources were modified. Production automated KYC remains **NO-GO**.
