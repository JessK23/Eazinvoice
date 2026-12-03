# Phase 3E.16P — Session Bootstrap Write-Footprint Diagnostic

## Verdict

**BLOCKED — SESSION BOOTSTRAP WRITE-FOOTPRINT VIOLATION**

## Root cause

`POST /__e2e__/session` does not have a read-only session path. The handler in `apps/api/src/server.js` calls `store.createE2eFixture(...)` for every bootstrap request, including requests using already-existing Alpha and Beta identities.

The call is made with:

- `allowPartialExistingUsers: true`
- `testOnly: true`
- `trustedCaller: "guarded-e2e-session"`

In `apps/api/src/store.js`, if the identities exist but the fixture is incomplete, `createE2eFixtureLocal` enters the partial-completion branch. It can create missing businesses, subscriptions and team membership, then `createE2eFixture` persists the resulting full state through `persistenceAdapter.mutateState` with operation `e2e.session.bootstrap`.

The relevant persistence path is:

```text
POST /__e2e__/session
  -> createE2eSession
  -> store.createE2eFixture
  -> createE2eFixtureLocal partial completion
  -> mutateState(operation: e2e.session.bootstrap)
  -> saveStateToPostgresWithinTransaction
  -> state-document upsert and indexed/core synchronization
```

The first observed physical DML is consistent with the `eazinvoice_state_documents` upsert in `saveStateToPostgresWithinTransaction`. The exact live SQL effect was not independently captured in this restricted environment, so the table attribution is source-traced rather than live-verified.

## Why the zero ceiling fails

The zero ceiling is correctly applied to the bootstrap operation, but the current instrumentation observes the DML result and then raises when the accumulated row count becomes `1`. The enclosing PostgreSQL transaction is then expected to roll back. This protects the committed database state, but it does not make the bootstrap operation zero-write.

## Persistence outcome

No live PostgreSQL postcheck was possible from the restricted Codex environment. Therefore this report does not claim independent database-state verification. Based on the transaction path, the guard error occurs inside the transaction before the request can complete, and the transaction cleanup path is intended to roll it back. The user-reported run established an HTTP 400 and no successful session; it did not establish a committed write.

## Minimal safe correction

Keep the `e2e.session.bootstrap` ceiling at zero. Add or use a guarded read-only session path that:

1. Loads the already-provisioned Alpha and Beta identities and their complete businesses/memberships without invoking fixture completion.
2. Refuses with a clear fail-closed error if the fixture is incomplete, instead of creating missing records.
3. Creates only in-memory session tokens.
4. Preserves the existing fixture-provisioning path as a separately authorized operation with its own write budget.

Do not increase the bootstrap ceiling, disable the guard, or alter Expense ceilings.

## Restrictions respected

- No endpoint retry.
- No database writes.
- No fixture reprovisioning.
- No Expense posting, reversal, or rejection.
- No source changes.
- No production access, Git staging, commit, push, or deployment.

## Final status

The session bootstrap contract and implementation disagree: the contract is zero-write, while the endpoint performs fixture reconciliation and persistence when identities are incomplete. A small test-only read-only session correction is required before browser verification can resume.
