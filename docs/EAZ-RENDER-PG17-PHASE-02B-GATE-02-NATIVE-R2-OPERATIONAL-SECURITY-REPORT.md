# EazInvoice Gate 02 Native-R2 Operational Security Report

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_NATIVE_R2_ACCEPTED`

## Process supervision

Added `runBoundedProcess()` with explicit executable/argument arrays, `shell:false`, bounded timeout, abort handling, exit-code/error handling, controlled stderr redaction, and a single terminal outcome. Timeout and cancellation call the child `kill()` method when available. The implementation does not claim Windows process-tree termination; child-tree cleanup requires live verification and a separately reviewed Windows process strategy.

No automatic retry or lifecycle progression exists.

## Server identity and ports

Port occupation and server identity remain injected checks. Server identity requires expected loopback host, port, database, instance ID and matching provenance. Successful TCP connectivity alone is not accepted. Time-of-check/time-of-use races remain live limitations unless the launched process and PostgreSQL identity are correlated after startup.

## Provenance and authorization

HMAC provenance binds canonical data directory, cluster ID, port, database, PostgreSQL 17, instance ID and lifecycle. Operation authorization is exact and operation-specific (`GATE02:<cluster>:<operation>`). Keys are passed by caller and are never printed or persisted by the wrapper. This is not protection against a fully compromised host or administrator-level filesystem access.

## Cleanup and lifecycle

Cleanup requires explicit authorization, stopped-state proof, matching provenance, ordinary non-reparse directory identity and protected-path rejection. It is not triggered implicitly after failure. Lifecycle transitions are now explicit:

`uninitialized → initialized → started → roles-provisioned → migrations-applied → verified → stopped → uninitialized`

Skipped transitions and repeated operations fail closed.

## Offline validation

```text
node --check scripts/phase-2b-native-provisioning.mjs  PASS
node --test tests/phase-2b-native-provisioning.test.js
8 passed, 0 failed
git diff --check                                      PASS
```

Negative coverage includes timeout, cancellation/termination, nonzero exit with redaction, occupied port, wrong server identity, forged provenance, authorization reuse, unsafe cleanup, invalid lifecycle transitions, and target/path rejection.

## Remaining blockers

- No native process was executed; Windows process-tree behavior remains unverified.
- No live port ownership or PostgreSQL server identity was verified.
- No actual provenance file/state was created.
- No PostgreSQL roles, migrations, RLS, tenant isolation, or cleanup were executed.

Recommendation: first live `initdb` authorization may be considered only after independent review of the exact data path, executable hashes, process timeout policy, provenance-key delivery, evidence directory, and cleanup authority. No live operation occurred in this milestone.
