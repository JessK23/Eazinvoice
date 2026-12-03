# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — entrypoint reconciliation

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_INITDB_ENTRY_R2_ACCEPTED`

## Root cause

R1 added `runAuthorizedInit()` but the module’s direct dispatcher rejected every
operation other than `inspect`. Authorization therefore existed only as an
internal export and had no supported command path.

## Remediation

The dispatcher now permits only an explicitly selected `init`. It requires the
cluster ID, canonical data directory, loopback host, dedicated port, exact
`initdb.exe` path, operation-specific confirmation, instance ID, and a
provenance-key file. The key is read at runtime and never printed or placed in
the process arguments. The default remains `inspect`; `start`, role
provisioning, migrations, verify, stop, cleanup, unknown operations, duplicate
arguments, and missing required inputs fail closed.

The existing `runAuthorizedInit()` still revalidates the target, requires a
verified non-elevated context, uses the shell-free bounded runner, verifies
cluster files, and records initialized provenance. It performs no follow-on
operation and performs no automatic cleanup or retry.

## Supported command syntax

```text
node scripts/phase-2b-native-provisioning.mjs --operation init --cluster-id run-20261122 --port 55441 --host 127.0.0.1 --data-dir "C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data" --initdb-path "C:\Program Files\PostgreSQL\17\bin\initdb.exe" --confirm GATE02:run-20261122:init --instance-id <approved-instance-id> --provenance-key-file <approved-protected-key-file>
```

The placeholders must be supplied by the separately approved authorization
procedure. This command was not executed.

## Offline verification

Focused native provisioning tests: 12 passed, 0 failed. Node syntax check and
`git diff --check` passed. The CLI dispatch test uses a mocked initializer and
does not invoke PostgreSQL or mutate a real cluster.

## Remaining risks

Live port ownership, actual filesystem writability, Windows process-tree
termination, binary replacement by a local administrator, and actual
`initdb` output remain unverified. Separate live authorization is still
required.
