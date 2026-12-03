# Phase 3E.16Q — Read-Only E2E Session Correction

## Verdict

**IMPLEMENTATION COMPLETE — LIVE POSTGRESQL VERIFICATION REQUIRED**

## Correction

The `/__e2e__/session` handler no longer invokes the fixture-provisioning method. It now calls `readExistingE2eFixture`, which:

- Resolves the requested Alpha and Beta identities from existing state.
- Validates active, verified company-user identities.
- Validates both owned businesses and optional requested business IDs.
- Validates both E2E subscriptions and their business ownership.
- Validates the Beta-owned membership granting Alpha access to Beta.
- Returns a read-only replay result and never persists state.
- Fails closed when any required relationship is missing, incompatible, or cross-owned.

The existing `createE2eFixture` and guarded partial-completion path remain available for separately authorized fixture setup and were not weakened.

## Modified files

- `apps/api/src/store.js`
- `apps/api/src/server.js`
- `tests/e2e-session-fixture.test.js`

## Verification

Passed:

- Complete existing fixture read-only replay.
- No state mutation during read-only replay.
- Missing business fails closed.
- Existing fixture provisioning tests remain passing.
- Partial-completion authorization tests remain passing.
- JavaScript syntax checks for `server.js` and `store.js`.

Focused result: **8 passed, 0 failed**.

## Safety status

- No PostgreSQL connection attempted from restricted Codex.
- No live session bootstrap retry.
- No fixture creation or repair.
- No Expense posting, reversal, or rejection.
- Expense ceilings unchanged: `1427` and `1468`.
- No migrations, RLS changes, Git staging, commit, push, or deployment.

## Remaining verification

Run the existing session-only Windows PowerShell verification against the already-running guarded server on port `3113`. The expected outcome is either an authenticated Alpha session with zero DML, or a precise fail-closed missing-fixture error. Do not run the full PostgreSQL Expense acceptance spec until that check passes.
