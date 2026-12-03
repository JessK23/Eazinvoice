# Phase 02B Gate 01 R2 Connection Boundary and Lifecycle Security

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_01_R2_ACCEPTED`

## 1. Corrections

- Added exact overall verification deadlines by deriving remaining time for every query.
- Added `AbortSignal` cancellation checks before and during verification.
- Added client disposal via `destroy()` or `end()` when BEGIN, query, rollback, timeout, or cancellation leaves the client uncertain.
- Preserved rollback on normal success and ordinary failure.
- Preserved strict target binding, Render `verify-full` policy, PEM CA validation, role-set checks, FORCE RLS checks, and ordered manifest comparison.
- Corrected the ledger query to use only the migration column present in the current schema.

## 2. TLS and target binding

TLS construction remains owned by the existing secure-startup path. Its canonical connection URL removes TLS query overrides before `pg.Pool` receives the explicit verified TLS object. The verifier itself rejects non-approved environments, production targets, mismatched host/port/database, missing role, weaker Render TLS, and invalid CA material before inspection SQL.

Live certificate-chain, hostname, endpoint and role verification remain unverified.

## 3. Lifecycle guarantees and limitations

The verifier now bounds the complete injected-client sequence with one deadline, not merely independent per-query timers. Cancellation is fail-closed. A timeout or cancellation cannot make the runner continue with an unverified client. Rollback is attempted when a transaction began; if rollback is unavailable or times out, the client is destroyed/ended best-effort.

The underlying PostgreSQL driver must still support actual query cancellation and socket termination in the live wrapper. JavaScript timeout alone cannot cancel a server-side query; this implementation disposes the client to prevent reuse, while live cancellation evidence remains required.

## 4. Inspection security

All SQL remains fixed literal SQL with parameterized role arrays. It contains no DDL, DML, grants, dynamic identifiers, side-effecting function calls, migration execution, or ledger repair. `BEGIN READ ONLY` precedes catalog inspection and `ROLLBACK` closes the transaction.

Role absence, prohibited attributes, unauthorized memberships, missing RLS/FORCE RLS, identity mismatch, unexpected ledger state, and manifest mismatch fail closed. Actual effective privileges and policy semantics require live evidence.

## 5. Tests

```text
node --check scripts/phase-2b-readonly-verifier.mjs  PASS
node --test tests/phase-2b-readonly-verifier.test.js tests/postgres-connection-contract.test.js tests/secure-startup-pool-wiring.test.js tests/secure-local-env-loader.test.js
21 passed, 0 failed
git diff --check                                      PASS
```

New tests cover slow-client timeout/disposal and pre-aborted cancellation. Existing tests cover TLS downgrade/conflict rejection, target mismatch, identity failure, missing roles, RLS failure, manifest mismatch, cleanup and ambient configuration rejection.

## 6. Recommendation

Offline controls are accepted. Do not authorize a live connection solely from this runner. A first read-only connection requires an independently approved wrapper that binds the exact client, endpoint, role, CA, timeout, cancellation, release/shutdown behavior and evidence directory. Live PostgreSQL privileges, TLS handshake, migration ledger, FORCE RLS and tenant isolation remain outstanding.

No PostgreSQL, Render, Docker, migration, deployment, GitHub, credential, or Recovery operation occurred.
