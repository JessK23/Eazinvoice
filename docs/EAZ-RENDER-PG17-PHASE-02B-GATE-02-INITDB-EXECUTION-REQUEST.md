# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — initdb execution request

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_INITDB_EXECUTION_PARTIAL`

This document requests separate authorization for one disposable-cluster
initialization. It is not authorization and no PostgreSQL utility was invoked.

## Target identity

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Windows account: `jess-kurian\jess`
- Elevation observation: the Administrators SID is present as “Group used for
  deny only”; the current process is non-elevated.
- Cluster ID: `run-20261122`
- Host: `127.0.0.1`
- Dedicated port: `55441`
- Data directory: `C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data`
- Database name derived by the wrapper:
  `eazinvoice_gate02_run-20261122`

The target data directory and its immediate run directory do not currently
exist. The path is outside the PostgreSQL installation directory and outside
the repository. No directory was created during this preparation.

## Approved binary and source integrity

`C:\Program Files\PostgreSQL\17\bin\initdb.exe` was inspected without
invocation. File version: `17.11`. SHA-256:

`D385519A50D2CD5E143E86C2C10ACFE0D44D3039D714C8211B804011BCA2409F`

Current source hashes:

- Wrapper:
  `9788FC31FF90F87FD40A9E9690F3DA805CBD6604CF9EFBDB1DD37F592B3FA91E`
- Tests:
  `B197EF811611AAD6FEFA154897DCFBEDB2068EB93CFB83C5F54D648B61426030`

## Requested operation

The intended restricted wrapper operation is an in-process call to
`runAuthorizedInit()` with:

- `confirmation = GATE02:run-20261122:init` supplied through the separately
  approved authorization channel;
- verified execution identity `{ verified: true, elevated: false }`;
- the exact cluster ID, canonical data directory, host, port, and initdb path
  above;
- a runtime provenance signing key and instance ID supplied without logging or
  placing either value in command-line arguments.

The native child-process invocation produced by that entrypoint is exactly:

```text
"C:\Program Files\PostgreSQL\17\bin\initdb.exe" --pgdata "C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data" --auth scram-sha-256
```

The authorization is operation-specific and cannot be reused for `start`, role
provisioning, migrations, verification, stop, or cleanup.

## Expected evidence

Success requires exit code 0, `PG_VERSION`, `postgresql.conf`, and a newly
written cluster-bound initialized provenance record. The operation must not
start PostgreSQL, create application roles, apply migrations, or run cleanup.

Nonzero exit, timeout, cancellation, interruption, missing cluster files, or
provenance-write failure must produce a manual-review failure. There is no
automatic retry or cleanup, and the resource must remain unclassified for
later review.

## Readiness limitation

The current module’s direct command-line entrypoint intentionally remains
inspection-only; it rejects state-changing CLI operations. Therefore there is
not yet a safe standalone shell command that invokes the restricted
programmatic entrypoint without embedding or exposing the provenance key.
The native command above is exact, but the operational dispatch mechanism
still requires a separately reviewed runner invocation. This prevents a full
`EXECUTION_READY` classification.

No initdb, pg_ctl, psql, PostgreSQL connection, directory mutation, cleanup,
role operation, migration, deployment, Render, GitHub, credential, or Recovery
operation occurred.
