# Phase 3E.12E — PostgreSQL E2E Fixture Correction

## Baseline

- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging index: empty.
- Target remains the isolated `eazinvoice_test` PostgreSQL database.
- No `/__e2e__/session` retry was performed in this phase.

## Root cause

The session endpoint previously performed user, subscription, and membership creation through separate store mutations. PostgreSQL state-version protection correctly rejected the sequence when the fixture's persistence view was stale, but earlier mutations could already have reached persistence/core-table synchronization. The endpoint therefore failed without issuing a session while leaving partial fixture state.

The failure was in the E2E fixture write boundary. No Expense accounting or financial mutation code was changed.

## Correction design

The fixture now uses a dedicated `createE2eFixture` store operation:

1. For PostgreSQL, it runs the complete synthetic fixture construction in a non-persisting transaction store inside the existing `persistenceAdapter.mutateState` authoritative transaction boundary.
2. The advisory lock and expected-version validation remain active.
3. The resulting state is committed once only after users, businesses, subscriptions, and membership are all constructed successfully.
4. The server creates the in-memory session only after the authoritative fixture commit succeeds.
5. For JSON/in-memory persistence, the same staged-state construction is saved as one snapshot.

No sleeps, blind retries, direct SQL writes, optimistic-concurrency bypass, authentication bypass, or accounting changes were introduced.

Repeated complete setup with the same identities is an idempotent replay. An incomplete pre-existing fixture fails closed and requires explicit isolated cleanup rather than creating duplicate identities.

## Exact file manifest

| File | Purpose | Test-only? | Production-reachable effect |
| --- | --- | --- | --- |
| `apps/api/src/store.js` | Adds the transactional E2E fixture construction and idempotent/partial-fixture guards, reusing existing persistence authority. | No, but only the local guarded E2E route calls it. | No new route or authentication behavior; ordinary accounting store methods are unchanged. |
| `apps/api/src/server.js` | Replaces the endpoint's independent fixture writes with the single fixture operation and delays session issuance until success. | E2E endpoint path only. | Existing local-only, test-mode, secret-gated route remains unchanged. |
| `tests/e2e-session-fixture.test.js` | Covers one-mutation provisioning, idempotent replay, failed setup without partial persistence, and incomplete-fixture fail-closed behavior. | Yes. | None. |
| `docs/eazinvoice-remediation-blueprint/217-phase-3e12e-postgresql-e2e-fixture-correction.md` | This implementation report. | Documentation. | None. |

## Authoritative-state handling

The PostgreSQL path uses the existing `mutateState` adapter and therefore the existing advisory transaction lock, locked state load, expected-version check, and single state-document commit. A failed transaction does not return a usable session and does not commit the staged fixture state.

The new unit tests use a transaction-shaped test adapter; they are not a substitute for live PostgreSQL execution. Live PostgreSQL retry and persistence/reload behavior remain acceptance work for Phase 3E.12F.

## Partial failure handling

- Same-request construction occurs in a non-persisting transaction store.
- A failure before the final commit leaves no newly staged fixture state in the test adapter.
- A complete replay returns the existing fixture rather than duplicating users, subscriptions, or membership.
- A partial pre-existing identity causes an explicit failure requiring cleanup.
- No automatic deletion was performed.

## Security guards

The following remain unchanged and are still enforced by `assertE2eAuthRequest` and `isE2eAuthConfigured`:

- `NODE_ENV=test` and non-production environment requirement.
- `EAZINVOICE_E2E_AUTH=true`.
- Strong local E2E secret.
- Loopback request restriction.
- Constant-time secret comparison.
- Existing session issuance and workspace membership behavior.

No OTP, password, token, cookie, JWT, production route, or secret was added to the report or logs.

## Regression results

- Focused fixture tests: **4 passed, 0 failed**.
- Relevant Expense, Web, persistence, and mutation-awaiting regressions: **34 passed, 0 failed**.
- Lint: **passed**.
- Build/syntax checks: **passed**.
- `git diff --check`: **passed**.
- Authentication security tests: **4 blocked by the known restricted-runner localhost `EACCES`**, not counted as passed.

The four blocked tests attempted local HTTP connections from the restricted execution environment. Their application assertions did not execute; no code failure is claimed for them.

## PostgreSQL test evidence

Read-only inspection through the approved elevated connection confirmed the target database as `eazinvoice_test`. No test write or session-endpoint retry was performed during this phase.

The earlier failed run's core-table manifest is:

| Record | Identity | Related core records |
| --- | --- | --- |
| Synthetic owner | `usr_0012`, `phase311c-owner-1791716472278-577b09e646143@e2e.eazinvoice.local` | Business `biz_0012`; subscription `sub_0001`, gateway order `e2e_usr_0012` |
| Synthetic beta owner | `usr_0013`, `phase311c-beta-1791716472278-577b09e646143@e2e.eazinvoice.local` | Business `biz_0013`; subscription `sub_0002`, gateway order `e2e_usr_0013` |
| Cross-business membership | `team_0001` | Owner `usr_0013`, accepted user `usr_0012`, beta business association |

No Expense records were created by the failed attempt. These records were not deleted because this phase authorizes no destructive database operation.

## Cleanup recommendation

Before Phase 3E.12F retries the endpoint, use an explicitly approved isolated-database cleanup operation limited to the manifest above, with foreign-key/dependency verification immediately before deletion. Do not use broad `DELETE`, `TRUNCATE`, reset, or database recreation. If attribution changes or is uncertain, retain the records and stop.

## Financial non-regression

The Expense accounting implementation was not modified. Relevant Expense accounting tests passed, including atomic posting, idempotency, rejection atomicity, reversal persistence, cash sufficiency, and reconciliation protection. The verified PostgreSQL financial-runtime baseline remains unchanged.

## Open acceptance gates

- Independent review of this correction.
- Controlled cleanup of the two isolated synthetic fixtures, if still required.
- Controlled retry of `/__e2e__/session` against `eazinvoice_test`.
- Authenticated browser Expense workflow verification.
- Existing browser, production-runtime, and deployment gates.

## Final verdict

**CORRECTION IMPLEMENTED — READY FOR INDEPENDENT ACCEPTANCE**

No staging, commit, push, deployment, production database access, or production configuration change was performed.
