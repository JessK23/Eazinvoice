# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — initdb authorization readiness

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_INITDB_PARTIAL`

## Scope

This is a non-mutating Windows preflight. No PostgreSQL utility was invoked, no
directory was created or deleted, and no database, role, migration, Docker,
Render, application, or Recovery operation was performed.

## Environment findings

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Account: `jess-kurian\jess`
- The account is listed in the Administrators group with “Group used for deny
  only” status. This indicates the current process is not elevated. `initdb`
  is normally suitable for a non-administrator process when the selected data
  directory is writable; actual writability was not tested by creating files.
- Proposed data directory (not created):
  `C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data`
- The proposed data directory and its immediate run directory do not exist.
  No existing PostgreSQL installation directory, repository directory,
  application database directory, or protected Recovery path is selected.
  The path is outside `C:\Program Files\PostgreSQL` and is under the current
  user’s local application-data area.
- Cluster identifier: `run-20261122`
- Proposed endpoint: `127.0.0.1:55441`
- Database naming convention: `eazinvoice_gate02_run-20261122`
- The selected host is loopback-only. Port availability was not probed because
  this phase is non-mutating and does not authorize a live service operation.

## PostgreSQL 17.11 binaries

The following files were inspected by absolute path only; none was invoked:

| Utility | Path | File version | SHA-256 |
|---|---|---:|---|
| initdb | `C:\Program Files\PostgreSQL\17\bin\initdb.exe` | 17.11 | `D385519A50D2CD5E143E86C2C10ACFE0D44D3039D714C8211B804011BCA2409F` |
| pg_ctl | `C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe` | 17.11 | `9885AC53AF9D67C76C1DDDE87C19E6B15539D7C482BCA70CD5EAD5DAD0B7CE3C` |
| psql | `C:\Program Files\PostgreSQL\17\bin\psql.exe` | 17.11 | `C290C7F0A3335F290F8C18011A1E5AFA03EE3CDD628697A5F3E767E5F1D3D10D` |

## Native-R2 integrity baseline

The current files match the accepted Native-R2 baseline:

| File | SHA-256 |
|---|---|
| `scripts/phase-2b-native-provisioning.mjs` | `55DEB01D99F4E98316B47C7AB1E3E584FA335B74B0BEA61B196C0DD15385E227` |
| `tests/phase-2b-native-provisioning.test.js` | `93A754CB31134EE25D0CBC5D2CDE818DF1CABF30F1EC71B9E384B0311C220E09` |
| `docs/EAZ-RENDER-PG17-PHASE-02B-GATE-02-NATIVE-R2-OPERATIONAL-SECURITY-REPORT.md` | `E0CAB1B78855F05C5CFA7E3B0FF9A9C7C3FAFDF9A60EB1B798FEFB14E4C6807F` |

## Provenance and authorization

The wrapper binds provenance to the cluster identifier, canonical data
directory, loopback host, port, database, PostgreSQL major version, instance
identifier, and lifecycle. Operation authorization is operation-specific and
uses the `GATE02:<clusterId>:<operation>` form. The signing key is supplied at
runtime and is not embedded in this report or command line.

These controls do not protect against a local administrator who can replace
the wrapper, data directory, executable, or key material. They also do not
establish process-tree ownership on Windows.

## Process-supervision limitations

The wrapper uses absolute executable paths, argument arrays, `shell: false`,
bounded waits, cancellation handling, and `child.kill()`. It does not claim
reliable Windows process-tree termination. A future live authorization must
therefore verify that no unexpected child process remains before any later
lifecycle operation.

## Exact proposed first operation

After a separate authorization and a fresh preflight, the wrapper’s `init`
invocation is equivalent to:

```text
"C:\Program Files\PostgreSQL\17\bin\initdb.exe" --pgdata "C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data" --auth scram-sha-256
```

This operation would initialize only the explicitly selected disposable data
directory. It does not start PostgreSQL, create application roles, apply
migrations, verify tenant isolation, or perform cleanup. The wrapper requires
an operation-specific authorization such as
`GATE02:run-20261122:init`; no token is recorded here.

The current module’s direct CLI intentionally rejects state-changing commands
and only exposes inspection output. Consequently, the command above is the
proposed native invocation, not an executable command through the current CLI.
An explicitly reviewed programmatic runner/entrypoint is still required before
live `initdb` authorization.

## Prohibited follow-on operations

No `pg_ctl start`, role provisioning, migration application, verification,
cleanup, API startup, Docker operation, or Recovery operation is authorized by
this preflight.

## Remaining blockers

1. The state-changing operational entrypoint is intentionally not wired for
   direct execution; it must be separately reviewed before authorization.
2. Port occupancy and launched-server identity remain live-only checks.
3. Windows process-tree termination remains a documented limitation.
4. Provenance-key delivery and operation authorization must be supplied by a
   separately approved live procedure.
5. No filesystem writeability or `initdb` result has been tested.

Accordingly, the environment is partially ready for review, but not ready for
execution authorization.
