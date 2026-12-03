# Phase 3E.12D — E2E PostgreSQL Session Provisioning Root-Cause Analysis

## Verdict

**ROOT CAUSE IDENTIFIED — NARROW E2E FIXTURE WRITE-SEQUENCE CORRECTION REQUIRED**

No source correction was implemented in this phase.

## Baseline

- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging index: empty.
- Target: isolated `eazinvoice_test` PostgreSQL database.

## Reconstructed sequence

The existing `/__e2e__/session` handler provisions in this order:

1. `api.createUser()` for the primary synthetic owner.
2. `api.createUser()` for the secondary synthetic owner.
3. Business lookup for both owners.
4. `api.createSubscription()` for the primary owner.
5. `api.createSubscription()` for the secondary owner.
6. `store.createTeamMember()` for cross-business membership.
7. In-memory session issuance.

The user and subscription methods are ordinary store mutations. They invoke persistence independently rather than participating in one fixture-level authoritative transaction.

## Failure evidence

The controlled invocation reached the guarded endpoint and returned:

`Postgres authoritative state changed before this write could commit.`

After the failure, aggregate diagnostics showed two synthetic users but no persisted businesses, subscriptions, memberships, state document, or Expense records. No session token was issued. The exact partial state is consistent with a fixture provisioning sequence that is not atomic and cannot safely advance through the PostgreSQL authoritative state/version contract.

The failure message is emitted by `saveStateToPostgresWithinTransaction()` when the expected state-document version does not match the locked PostgreSQL version. The check is correct and must not be disabled.

## Root-cause classification

**B / E — Incorrect fixture write sequencing and PostgreSQL adapter integration boundary.**

The existing E2E fixture assumes that a series of independently persisted mutations can provision one session safely. PostgreSQL authoritative state requires each mutation to operate from the current locked state/version, or the fixture must use one explicitly atomic fixture mutation. The failure is not evidence of an Expense accounting defect.

## Security and financial assessment

- E2E guards remain non-production, loopback-only, and secret-gated.
- No authentication guard was bypassed.
- No Expense record or financial journal was created.
- The verified Expense advisory-lock and atomic mutation path is separate from this fixture sequence.
- An unrelated existing startup log warning also appeared: `api.listProviderRecoveryEvents is not a function or its return value is not iterable`. It was not used as the cause of the provisioning failure and is outside this phase.

## Minimal correction proposal

Do not change authentication semantics or Expense accounting. The smallest safe correction should be one of these explicitly test-support-scoped designs:

1. Add a PostgreSQL-aware E2E fixture mutation that provisions the synthetic users, businesses, subscriptions, membership, and session-associated state inside one existing `withAuthoritativeStateMutation` boundary; or
2. Refactor the fixture to reload/await the authoritative store state between every persisted mutation, with idempotent fixture keys and a controlled partial-fixture recovery policy.

The preferred design is the smallest existing authoritative transaction composition that preserves the local-only E2E secret guards and does not expose a production route. It must include regression coverage for retry, stale partial fixtures, and no production startup.

## Cleanup status

The two synthetic users from the failed run remain in `eazinvoice_test`. They were not deleted because this phase is read-only and does not authorize destructive cleanup. A later controlled phase must use an explicit isolated-fixture cleanup or reset procedure before retrying.

## Final result

The blocker is a narrow PostgreSQL E2E fixture provisioning contract, not a broad PostgreSQL or Expense financial defect. Proceed to a separately authorized test-support correction phase; do not rerun the session endpoint until the write sequence and cleanup boundary are corrected.
