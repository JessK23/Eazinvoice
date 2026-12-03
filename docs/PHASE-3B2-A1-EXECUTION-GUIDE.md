# Phase 3B.3R — A1 Smoke-Test Execution Guide

This guide is procedural only and is not authorization.

Target: `phase3a-upgrade-rehearsal-1`  
Host: `127.0.0.1`  
Port: `55492`  
Database: `eazinvoice_phase3a_upgrade_rehearsal`  
Container: `eazinvoice-phase3a-upgrade-rehearsal-1`  
Volume: `eazinvoice-phase3a-upgrade-data-1`  
Network: `eazinvoice-phase3a-upgrade-net-1`

Use the approved immutable PostgreSQL 17 digest and an ignored `.env.phase3a-a1` containing only disposable credentials.

```powershell
$ErrorActionPreference = 'Stop'
$image = 'postgres@sha256:31ba9c94a03ada9988f2bb493a22a75eef3a185884533e5cdbcd498ea835b08f'
$container = 'eazinvoice-phase3a-upgrade-rehearsal-1'
$volume = 'eazinvoice-phase3a-upgrade-data-1'
$network = 'eazinvoice-phase3a-upgrade-net-1'
$db = 'eazinvoice_phase3a_upgrade_rehearsal'
docker image inspect $image --format '{{index .RepoDigests 0}}'
Get-NetTCPConnection -LocalPort 55492 -ErrorAction SilentlyContinue
docker ps -a --filter "name=^/$container$"
docker volume ls --format '{{.Name}}' | Select-String -SimpleMatch $volume
docker network ls --format '{{.Name}}' | Select-String -SimpleMatch $network
```

If any named resource exists unexpectedly, stop and preserve it.

After separate authorization and a clean preflight only:

```powershell
docker network create $network
docker volume create $volume
docker run -d --name $container --network $network -p 127.0.0.1:55492:5432 -v "${volume}:/var/lib/postgresql/data" -e POSTGRES_DB=$db -e POSTGRES_USER=phase3a_admin --env-file .env.phase3a-a1 $image
```

The ignored secret file must provide the disposable PostgreSQL password and the runner must receive an explicit, separately held connection string through `PHASE3A_CONNECTION_STRING`; it must not use `DATABASE_URL`. Set `PHASE3A_SECRET_FILE` to the restricted secret-file path. Do not print either variable.

After PostgreSQL readiness and exact identity verification, the single authorized execution command is:

```powershell
$env:PHASE3A_EXECUTION_APPROVED = 'true'
$env:PHASE3A_SECRET_FILE = (Resolve-Path '.env.phase3a-a1').Path
$secret = Get-Content $env:PHASE3A_SECRET_FILE | ConvertFrom-StringData
$env:PHASE3A_CONNECTION_STRING = "postgresql://phase3a_admin:$([uri]::EscapeDataString($secret.POSTGRES_PASSWORD))@127.0.0.1:55492/eazinvoice_phase3a_upgrade_rehearsal"
node scripts/phase-3a-upgrade-rehearsal.mjs --execute --authorize-a1
```

The runner creates the baseline, inserts synthetic fixtures, captures a baseline snapshot, applies 026–044, compares snapshots and emits `A1_SMOKE_TEST_ONLY`. Preserve the target and evidence on failure; do not retry or clean up automatically. The current implementation deliberately blocks until the post-upgrade boundary-fixture SQL is completed and reviewed; it must report that condition as nonzero, never as a successful A1 result.
