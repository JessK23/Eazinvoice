# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — parameter resolution

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_INITDB_PARAMETERS_BLOCKED`

## Root cause

The final authorization command contains two intentional placeholders:
`<approved-instance-id>` and `<approved-protected-key-file>`. Repository source
does not establish concrete values for either parameter, so no complete command
can be safely reconstructed.

## Instance identifier

`instanceId` is a separate provenance field; it is not required to equal the
cluster ID. `createProvenance()` includes it in the HMAC-protected body, and
`verifyProvenance()` requires the later value to match. The source does not
generate, register, or persist an approved instance identifier before `init`.
The tests use only synthetic `instance-1` values, which are not production
authorization evidence.

Required resolution: an authorized operator must establish a fresh unique
instance identifier for `run-20261122`, record its derivation/registration in
the execution authorization, and provide it to the wrapper without silently
substituting the cluster ID. This requires separate approval.

## Protected provenance key

The wrapper accepts a caller-supplied key and computes an HMAC. The CLI reads
the contents of the path supplied by `--provenance-key-file`; it currently
checks only that the file is readable and nonempty. Source review found no
approved absolute key path, key provisioning record, ownership/ACL validation,
rotation policy, or existing cluster-specific key reference. No key contents
were read, copied, displayed, generated, or replaced.

Required resolution: separately provision or identify an approved protected
key file, with an absolute path, owner/access-control requirements, and
cluster/authorization binding. Its contents must remain outside logs and
command-line arguments. The current source’s lack of ACL verification must be
accepted by separate security review or corrected under a separate task; it is
not bypassed here.

## Verified state

- Cluster ID: `run-20261122`
- Port: `55441`
- Data directory: `C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data`
- Approved executable: `C:\Program Files\PostgreSQL\17\bin\initdb.exe`
- Data directory remains absent.
- Existing authorization remains unused.
- No PostgreSQL utility or database operation was executed.

## Command status

No complete sanitized command can be produced. The unresolved form remains:

```text
node scripts/phase-2b-native-provisioning.mjs --operation init --cluster-id run-20261122 --port 55441 --host 127.0.0.1 --data-dir "C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data" --initdb-path "C:\Program Files\PostgreSQL\17\bin\initdb.exe" --confirm GATE02:run-20261122:init --instance-id <approved-instance-id> --provenance-key-file <approved-protected-key-file>
```

This command must not be executed with placeholders or invented substitutions.

## Required approvals

1. Approve and register the concrete instance identifier.
2. Approve the protected key provisioning/lookup mechanism and absolute path.
3. Confirm key ownership and ACL requirements.
4. Resolve or separately approve the wrapper’s key-file ACL verification gap.
5. Issue a new complete execution authorization; the blocked authorization is
   not consumed and must not be silently amended.
