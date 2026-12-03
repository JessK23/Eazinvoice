# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — simplified authorization assessment

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_SIMPLIFIED_AUTH_PARTIAL`

This is an architecture assessment only. No authorization mechanism was
removed or changed, no token/key was generated, and no PostgreSQL utility ran.

## Threat model

The disposable local cluster is intended to protect against accidental target
confusion, unauthorized lifecycle progression, replay after interruption,
path/reparse substitution, wrong PostgreSQL binaries, and accidental access to
existing EazInvoice or Recovery resources. It does not protect against a fully
privileged local administrator or SYSTEM, who can replace binaries, alter
files, inspect process memory, or bypass ordinary ACLs.

The fixed target remains cluster `run-20221122`, port `55441`, loopback host,
and the canonical disposable data path. The existing wrapper already verifies
these values, uses an operation-specific confirmation, and runs shell-free with
bounded supervision.

## Alternatives

### A — Existing HMAC with Windows-native adapter

This provides durable, tamper-evident provenance across process restarts and
binds the signature to cluster, path, port, database, PostgreSQL version,
instance ID, and lifecycle. Its cost is a trusted Windows security-descriptor
and same-handle adapter plus protected key provisioning. It is the strongest
option, but currently unavailable in the repository.

### B — Node one-time authorization with independent trust

A random token alone is insufficient. To prevent replay after restart, an
authoritative consumed-state record must persist outside the process. To make
the record tamper-evident, it needs an independently protected signing key,
OS-protected store, or an external authorization service. Delivering the token
through a command line or ordinary environment variable risks disclosure.

A viable version would require a protected local broker or OS credential store
that issues a token bound to `init`, cluster ID, canonical path, executable
hash, and a nonce, atomically marks it consumed before execution, and records
the result. That is not present and would introduce new trust components.

### C — Human-controlled local initialization

An operator explicitly reviews the target, binary hash, non-elevated identity,
empty data path, and exact command, then executes one bounded `init` operation.
Evidence records the preflight, command identity, exit result, and filesystem
verification. This is the simplest model for a disposable local test when the
threat model excludes a hostile administrator, but it does not provide
cryptographic provenance or reliable replay prevention after an interrupted
process unless an external human-maintained record is trusted.

## Recommendation

Recommend **C** for this disposable local acceptance cluster, explicitly with
the limitations above, if the project accepts human authorization as the
trust anchor. Keep the existing HMAC path available for environments requiring
durable machine-verifiable provenance. Do not replace A with an unprotected
random token.

Under the stronger requirements of replay prevention across restarts and
tamper-evident evidence, only A or a fully designed B satisfies the objective.
The current repository cannot claim that simplified authorization meets those
requirements.

## Required safeguards for C

1. Fresh read-only preflight of exact cluster, path, port, binary hash, and
   non-elevated identity.
2. Explicit human approval for `init` only.
3. No token in logs, command-line arguments, or ordinary environment variables.
4. One attempt, no retry, no automatic cleanup or lifecycle progression.
5. Filesystem-only postcondition checks; no server start or database access.
6. Evidence stored outside the disposable data directory and reviewed before
   any later operation.

## Approvals and residual risks

Separate approval is required to accept the loss of cryptographic provenance,
to define how a human records an authorization as consumed, and to accept the
local-administrator limitation. Existing HMAC controls remain unchanged until
that approval and a replacement design review are complete.
