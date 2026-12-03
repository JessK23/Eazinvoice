# EazInvoice Phase 02B Gate 02 Disposable Environment Readiness

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_ENV_PARTIAL`

This was inspection-only. No PostgreSQL connection, Docker daemon/container operation, service startup, migration, role change, credential change, Render, deployment, GitHub, or Recovery operation occurred.

## PostgreSQL client availability

PostgreSQL 17.11 binaries are installed at:

```text
C:\Program Files\PostgreSQL\17\bin\psql.exe     17.11
C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe  17.11
C:\Program Files\PostgreSQL\17\bin\initdb.exe  17.11
```

The PostgreSQL binaries are not on PATH. Any future command must use the absolute executable path and verify the expected major version before connecting.

## Docker availability

Docker and Docker Compose executables are installed and discoverable:

```text
docker.exe: C:\Users\Jess\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe
docker-compose.exe: C:\Users\Jess\AppData\Local\Programs\DockerDesktop\resources\bin\docker-compose.exe
```

The executables were not invoked. Docker daemon availability, images, containers and volumes remain unverified.

## Existing disposable configuration

The repository contains several unrelated KYC and recovery Compose files, but no dedicated Gate 02 PostgreSQL 17 provisioning file or executable Gate 02 bootstrap script was identified. Existing Compose files must not be reused without independent target and ownership review. The approved plan currently defines a generated loopback target such as `127.0.0.1:55441/eazinvoice_gate02_<runid>`.

The migration manifest contains 46 entries, ending with `053_startup_read_role.sql`; migrations 045–052 remain excluded. Manifest SHA-256:

`57B349848567E4D7B3831578BF50E809BE740678CA89E4114F15CD84F0C54A75`

## Isolation assessment

The plan is loopback-only and denies known existing/protected database names, but no local provisioning mechanism currently enforces those gates. The first state-changing command cannot safely be executed until a separately reviewed disposable provisioning wrapper or exact operator procedure is approved.

Render/staging/production cannot be selected by the plan's intended host/database rules, but this has not been exercised against a live target.

## Safe first command

The first permitted command after separate approval is a non-connecting client check:

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' --version
```

The first database command, still not authorized here, must be an identity-only read-only preflight against the newly created loopback database using the exact approved role and no ambient fallback. No provisioning or migration command is ready for execution because the dedicated Gate 02 wrapper is not present.

## Missing prerequisites

- Dedicated PostgreSQL 17 disposable provisioning procedure or reviewed Compose file.
- Verified Docker daemon/image availability, if Docker is selected.
- Explicit temporary role and ownership creation procedure.
- Fresh-target existence and denylist check implementation.
- Approved credential injection mechanism that does not expose secrets.
- Separate authorization for database creation, role creation, migrations, read-only verification, tenant tests, and cleanup.

## Required approval boundaries

Approval must be separate for provisioning, role/grant creation, execution of migrations 001–044 and 053, Gate 01 read-only verification, Company A/B state-changing tests, and cleanup. No approval may include Render, existing EazInvoice, production, staging, or Recovery targets.

## Conclusion

The local PostgreSQL 17 client and Docker executables are present, but the disposable acceptance environment is not execution-ready because the isolated provisioning mechanism and daemon state are unverified. Status remains `EAZ_RENDER_PG17_PHASE_02B_GATE_02_ENV_PARTIAL`.
