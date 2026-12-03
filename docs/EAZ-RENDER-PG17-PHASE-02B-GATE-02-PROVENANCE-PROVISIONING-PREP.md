# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — provenance provisioning preparation

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_PROVENANCE_PREP_PARTIAL`

This is a source-only provisioning specification. No identifier, key, file,
directory, or ACL was created or modified, and no PostgreSQL utility ran.

## Implemented security contract

- Provenance uses HMAC-SHA256 over JSON containing cluster ID, normalized data
  directory, loopback host, port, derived database, PostgreSQL major version,
  instance ID, and lifecycle.
- Verification recomputes the signature and compares the bound fields,
  instance ID, and optional lifecycle.
- `instanceId` is caller-supplied and must be nonempty; the wrapper currently
  enforces no format, entropy, uniqueness, registration, or cluster-specific
  namespace.
- The key is caller-supplied and must be nonempty; the wrapper currently
  enforces no entropy, encoding, file ACL, owner, inheritance, or key-to-cluster
  binding outside the HMAC payload.
- Authorization is operation-specific through
  `GATE02:<clusterId>:<operation>`; `init` must not be reused for other stages.
- The CLI reads a supplied key-file path but does not currently verify its NTFS
  security descriptor.

These are implemented facts, not assumptions. The remaining controls below are
provisioning requirements requiring separate approval.

## Proposed instance identifier

Proposal: `gate02-run-20261122-i01`

This is distinct from cluster ID `run-20261122` and is suitable as an opaque
provenance identifier. It is not yet approved and has not been collision-checked
against an approved registry. A future provisioning step must atomically reserve
it for the exact cluster, data directory, and port. If no registry record
exists or a collision is found, provisioning must stop.

## Proposed protected key

Proposed path, not created:

`C:\Users\Jess\AppData\Local\EazInvoice\gate02\keys\run-20261122.provenance.key`

Recommended key specification: 32 random bytes from a Windows/.NET
cryptographic random source, encoded as exactly 64 lowercase hexadecimal
characters. The procedure must reject empty, short, malformed, duplicated, or
unexpectedly long material and must never print the key.

Required NTFS policy: current operator as owner; access only for the operator
and SYSTEM as required by the host; inheritance disabled; no Users, Everyone,
Administrators, repository, or other broad access. Directory and file ACLs must
be read back and independently recorded. The current wrapper does not enforce
these requirements.

The key must be generated once, created exclusively, verified by a nonsecret
fingerprint, and never replaced or reused for another cluster. A nonsecret
registry record should bind its fingerprint to the instance and cluster.

## Future separately authorized sequence

1. Reserve `gate02-run-20261122-i01` in an approved local registry; stop on
   collision.
2. Validate the key directory is outside the repository and is not a reparse
   point.
3. Generate 32 cryptographically random bytes and create the key file
   exclusively at the approved absolute path.
4. Apply the approved restrictive NTFS owner/ACL policy and read it back.
5. Record only nonsecret path, instance binding, ACL summary, creation time,
   and key fingerprint. Do not execute `initdb` in this phase.
6. Issue a new complete `init` authorization containing the concrete instance
   ID and key path.
7. Produce the sanitized command below for independent review.

Illustrative future PowerShell implementation may use
`[System.Security.Cryptography.RandomNumberGenerator]::Fill()` with a 32-byte
buffer, exclusive file creation, and a `FileSecurity` descriptor with
inheritance disabled. The exact ACL operation requires separate approval.

## Sanitized future init command

Only after the proposal is approved and key/registry evidence exists:

```text
node scripts/phase-2b-native-provisioning.mjs --operation init --cluster-id run-20261122 --port 55441 --host 127.0.0.1 --data-dir "C:\Users\Jess\AppData\Local\EazInvoice\gate02\run-20261122\data" --initdb-path "C:\Program Files\PostgreSQL\17\bin\initdb.exe" --confirm GATE02:run-20261122:init --instance-id gate02-run-20261122-i01 --provenance-key-file "C:\Users\Jess\AppData\Local\EazInvoice\gate02\keys\run-20261122.provenance.key"
```

This is not an authorization or execution command today.

## Blockers and approvals

- Instance-ID uniqueness and registry reservation are unverified.
- The key file does not exist and must not be created without separate
  approval.
- Exact key ACL/owner policy requires approval.
- Wrapper key-file ACL validation is not implemented and must be separately
  accepted or corrected.
- A new complete execution authorization is required; the prior blocked
  authorization remains unused.

Classification is PARTIAL because the specification is prepared, but live
parameter establishment and security evidence are intentionally absent.
