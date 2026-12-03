# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — final initdb authorization package

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_INITDB_FINAL_READY`

This package is prepared for authorization only. It does not authorize or
execute the operation.

## Verified target

- Account: `jess-kurian\jess`
- Elevation: Administrators membership is present as “Group used for deny
  only”; the current process is non-elevated.
- Cluster ID: `run-20261122`
- Host: `127.0.0.1`
- Dedicated port: `55441`
- Data directory: `C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data`
- Data directory existence: false at final preflight; it was not created.
- Derived database name: `eazinvoice_gate02_run-20261122`

## Binary and source integrity

- `initdb.exe`: `C:\Program Files\PostgreSQL\17\bin\initdb.exe`
- File version: `17.11`
- Binary SHA-256:
  `D385519A50D2CD5E143E86C2C10ACFE0D44D3039D714C8211B804011BCA2409F`
- Accepted wrapper SHA-256:
  `5591C22CA4DA61AB11F4C2CC7FCAA7F8F6E9248DA5D4BDB42795FF9505DFD700`
- Current test SHA-256:
  `3FA7CDF966343F909474A1993DBE02D6ED793245334C658409077F76C8279593`

The dispatcher defaults to `inspect`. It permits `init` only when explicitly
selected and fully parameterized. Other state-changing operations are rejected
by the dispatcher.

## Exact proposed command

The following is the complete supported CLI shape. Placeholder values must be
provided through the separately approved authorization procedure and must not
be printed or placed in logs:

```text
node scripts/phase-2b-native-provisioning.mjs --operation init --cluster-id run-20261122 --port 55441 --host 127.0.0.1 --data-dir "C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data" --initdb-path "C:\Program Files\PostgreSQL\17\bin\initdb.exe" --confirm GATE02:run-20261122:init --instance-id <approved-instance-id> --provenance-key-file <approved-protected-key-file>
```

Authorization is bound to the exact `init` operation and cluster ID. The
entrypoint revalidates the canonical path, exact executable, loopback target,
non-elevated execution context, and nonexistent data directory. The HMAC key
is read from the protected file and is not exposed as a command-line secret.

## Operation boundary

The sole child invocation is:

```text
"C:\Program Files\PostgreSQL\17\bin\initdb.exe" --pgdata "C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data" --auth scram-sha-256
```

It cannot start PostgreSQL, create application roles, apply migrations, run
verification, or perform cleanup. There is no automatic retry or progression.

## Expected evidence and failure handling

Success requires exit code 0, expected `PG_VERSION` and `postgresql.conf`, and
an initialized cluster-bound provenance record. Timeout, cancellation,
nonzero exit, target mismatch, missing expected files, or provenance failure
must stop with manual review. The wrapper does not delete or repair a failed
resource.

No PostgreSQL utility, connection, cluster initialization, role operation,
migration, cleanup, Docker, Render, deployment, GitHub, credential, or
Recovery operation occurred during preparation.
