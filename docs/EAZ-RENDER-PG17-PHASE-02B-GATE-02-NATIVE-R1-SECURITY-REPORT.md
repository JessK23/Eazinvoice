# EazInvoice Gate 02 Native-R1 Security Report

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_NATIVE_R1_PARTIAL`

## Changes

Updated `scripts/phase-2b-native-provisioning.mjs` with strict CLI parsing and inspect-only default, operation-specific confirmation tokens, HMAC-bound provenance containing cluster ID, canonical data path, port, database, PostgreSQL major version, instance ID and lifecycle, lifecycle transition validation, port-occupation rejection seams, server identity/provenance verification, cleanup preflight, shell-free execution, and redacted process errors.

Updated `tests/phase-2b-native-provisioning.test.js` with mocked negative cases for forged provenance, authorization reuse, invalid transitions, occupied ports, server identity mismatch, unsafe cleanup, and ambiguous operations.

## Lifecycle model

`absent -> initialized -> running -> stopped -> absent` is enforced. Role provisioning, migration application and verification are not implicit transitions. A local HMAC provenance token is treated only as a cluster-bound workflow artifact; it is not protection against a fully compromised host or administrator access.

Interrupted initialization or startup remains incomplete and must not be auto-cleaned. Cleanup requires a separate exact operation token, stopped-state proof, provenance match, non-reparse data directory, and explicit review.

## Windows/process safeguards

The wrapper uses absolute PostgreSQL 17 paths, `shell:false`, explicit argument arrays, and redacted stderr. Actual process timeout/termination and Windows port/service inspection remain live operational requirements; no executable was invoked.

## Validation

```text
node --check scripts/phase-2b-native-provisioning.mjs  PASS
node --test tests/phase-2b-native-provisioning.test.js
7 passed, 0 failed
git diff --check                                      PASS
```

## Remaining blockers

- No live port/service identity check has been performed.
- No instance provenance has been established on disk.
- No bounded operational process supervisor or cleanup executor has been run.
- No PostgreSQL cluster, role, migration, RLS, or tenant-isolation acceptance has occurred.
- The first live `initdb` operation requires separate approval naming the exact new data path, cluster ID, port, executable hashes, confirmation token, and evidence directory.

Recommendation: do not authorize live `initdb` yet; independently review process supervision and cleanup implementation first.

No PostgreSQL, `initdb`, `pg_ctl`, `psql`, Docker, Render, migration, role, grant, deployment, GitHub, credential, cleanup, or Recovery operation occurred.
