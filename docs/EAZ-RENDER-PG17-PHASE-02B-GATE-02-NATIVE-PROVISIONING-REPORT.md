# EazInvoice Gate 02 Native PostgreSQL Provisioning Wrapper

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_NATIVE_PREP_PARTIAL`

## Wrapper architecture

Added `scripts/phase-2b-native-provisioning.mjs` with offline-testable boundaries for explicit disposable cluster configuration, PostgreSQL 17 executable paths, loopback-only host and port validation, unsafe/existing data-directory rejection, parent reparse-point rejection, cluster-bound authorization confirmation `GATE02:<clusterId>` for mutations, exact 46-entry manifest and migration 053 pinning, and shell-free process invocation with redacted stderr.

The command model is `inspect`, `init`, `start`, `provision-roles`, `apply-migrations`, `verify`, `stop`, and `cleanup`. Invocation construction is explicit and never chains into the next state-changing stage.

## Safeguards

The wrapper rejects remote hosts, reserved identifiers, installation data paths, existing data directories, invalid ports, and wrong manifest fingerprints. It uses absolute `initdb.exe`, `pg_ctl.exe`, and `psql.exe` paths and `shell:false`. Mutating operations require confirmation bound to the cluster ID. No existing resources are deleted by the offline implementation.

## Migration boundary

The wrapper pins the 46-entry manifest, including both 006 files and 053, and rejects candidates 045–052. Migration execution remains separately authorized and is not automatically invoked. Role provisioning must create disposable roles only; no shared-cluster role reuse is assumed.

## Offline tests

```text
node --check scripts/phase-2b-native-provisioning.mjs  PASS
node --test tests/phase-2b-native-provisioning.test.js
4 passed, 0 failed
git diff --check                                      PASS
```

Tests use mocked filesystem/process boundaries and cover existing data directories, unsafe/remote targets, reserved identifiers, invalid ports, authorization transitions, manifest fingerprint/scope, explicit executables, and loopback invocation.

## Remaining limitations

The native wrapper has not been executed and no live cluster has been created. Docker/service state, port occupancy, PostgreSQL version output, role provisioning, migration execution, live RLS, cleanup provenance, and tenant isolation remain unverified. Before live use, the wrapper needs an independently reviewed operational entry point that records ownership/provenance markers and implements bounded cleanup only after those markers are verified.

## Proposed first live step

After separate authorization, the first non-mutating step is:

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' --version
```

The first state-changing step would be an explicitly approved `init` invocation against a newly generated, nonexistent data directory with confirmation `GATE02:<clusterId>`. It must not be run until the remaining limitations and authorization gates are reviewed.

No PostgreSQL, `initdb`, `pg_ctl`, `psql`, Docker, Render, migration, role, grant, deployment, GitHub, credential, cleanup, or Recovery operation occurred.
