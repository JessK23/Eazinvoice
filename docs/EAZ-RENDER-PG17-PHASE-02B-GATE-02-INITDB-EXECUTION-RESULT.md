# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — initdb execution result

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_INITDB_EXECUTION_BLOCKED`

## Attempt

No `initdb` attempt was invoked. The authorization was not consumed.

The mandatory preflight stopped because the approved authorization report’s
command contains unresolved placeholders:

```text
--instance-id <approved-instance-id> --provenance-key-file <approved-protected-key-file>
```

The wrapper requires those values to construct provenance, and the execution
authorization requires a complete, unambiguous command. No substitute values
were invented and no secret files were searched for or exposed.

## Verified preflight evidence

- Account: `jess-kurian\jess`
- Elevation: Administrators group was present as “Group used for deny only”;
  current process was non-elevated.
- Cluster ID: `run-20221122` as specified by the approved package and command.
- Dedicated port: `55441`
- Data directory: `C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20221122\data`
- Data directory existed: false
- Authorization report SHA-256:
  `8A981F4CE22E44D4FB5E5CB5C1F4714CEE010396507A1C8B8CE362CF575189AF`
- Wrapper SHA-256:
  `5591C22CA4DA61AB11F4C2CC7FCAA7F8F6E9248DA5D4BDB42795FF9505DFD700`
- `initdb.exe`: `C:\Program Files\PostgreSQL\17\bin\initdb.exe`
- `initdb.exe` version: `17.11`
- `initdb.exe` SHA-256:
  `D385519A50D2CD5E143E86C2C10ACFE0D44D3039D714C8211B804011BCA2409F`

## Prohibited operations confirmation

No PostgreSQL utility, database connection, directory creation, cluster
initialization, server startup, role creation, migration, cleanup, Docker,
Render, deployment, GitHub, credential, or Recovery operation occurred.

## Required authorization correction

Provide a separately reviewed execution package containing the concrete
approved instance ID and a protected provenance-key-file path, or explicitly
authorize a safe mechanism that supplies both without logging their contents.
Do not reuse this blocked authorization automatically.
