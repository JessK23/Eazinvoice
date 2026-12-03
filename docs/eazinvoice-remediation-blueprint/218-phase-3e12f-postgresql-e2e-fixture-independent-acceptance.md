# Phase 3E.12F — PostgreSQL E2E Session Fixture Independent Acceptance

## Baseline

- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging index: empty.
- No source or test changes were made during acceptance.
- Report 217 and the correction candidate remained uncommitted.

## Exact correction diff

The correction was independently reviewed in:

- `apps/api/src/store.js`
- `apps/api/src/server.js`
- `tests/e2e-session-fixture.test.js`

The store reuses the existing `persistenceAdapter.mutateState` transaction boundary and constructs the complete fixture in a non-persisting transaction store. The server issues an in-memory session only after the authoritative fixture operation succeeds. The version check and advisory lock were not bypassed. No unrelated store method, Expense logic, accounting logic, or production authentication behavior changed.

## Security review

Passed. The existing route still requires:

- test/non-production environment;
- `EAZINVOICE_E2E_AUTH=true`;
- a strong E2E secret;
- loopback origin/address; and
- constant-time secret comparison.

No production-accessible route, OTP bypass, hardcoded session token, credential, or authentication guard change was introduced.

## Database isolation

Passed for this acceptance run:

- Database: `eazinvoice_test`
- Server: local PostgreSQL at `::1:5432`
- Observed database identity: `eazinvoice_test`
- Observed connection role: local `postgres`
- No Render or production database was accessed.

The database identity and loopback server were checked before writes. The connection role is broader than the preferred restricted runtime role; that is an environment-hardening limitation, but the target database was conclusively isolated for this acceptance and all writes were bounded to synthetic fixture data.

## Residual cleanup

The two Phase 3E.12C residual users were independently mapped before cleanup:

- `usr_0012` / `biz_0012` / `sub_0001` / `team_0001` dependencies
- `usr_0013` / `biz_0013` / `sub_0002` dependencies
- One audit event `baud_0001`
- Eight mirrored `eazinvoice_records` entries across users, businesses, subscriptions, membership, and audit events

The first cleanup attempt detected an unexpected mirrored-row count and rolled back without deleting anything. A corrected exact-ID transaction then deleted only the verified records with the expected counts:

- users: 2
- businesses: 2
- subscriptions: 2
- team members: 1
- business audit events: 1
- mirrored state records: 8

No broad delete, truncate, reset, or database recreation was used.

## Regression results

The approved elevated execution path removed the prior localhost evidence gap:

- E2E fixture tests: **4 passed, 0 failed**
- Authentication tests: **4 passed, 0 failed**
- Expense accounting tests: **14 passed, 0 failed**
- Expense Web tests: **12 passed, 0 failed**
- Persistence/mutation tests: **4 passed, 0 failed**
- Combined relevant set: **34 passed, 0 failed**

The earlier restricted-runner `EACCES` was therefore classified as an execution-environment limitation, not a product failure.

## Live session invocation

A local PostgreSQL-backed server was started on loopback only, using the isolated database and existing E2E guard. A fresh synthetic namespace was used.

- First guarded `/__e2e__/session` request: HTTP `201`
- Session token returned: yes; token value not recorded
- Fixture identities returned: yes
- Authentication classification: `local-test-only`

## PostgreSQL persistence

Read-only verification after the live requests confirmed the first fresh fixture pair persisted exactly:

- users: `usr_0014`, `usr_0015`
- businesses: `biz_0014`, `biz_0015`
- subscriptions: `sub_0003`, `sub_0004`
- membership: `team_0002`
- no Expense or financial records created

A second fresh fixture pair used for browser smoke persisted separately:

- users: `usr_0016`, `usr_0017`
- businesses: `biz_0016`, `biz_0017`
- subscriptions: `sub_0005`, `sub_0006`
- membership: `team_0003`

## Idempotent replay

The first fixture request was repeated with the same identities and parameters:

- HTTP `201` on replay
- same user IDs returned
- same business IDs returned
- no duplicate users, businesses, subscriptions, memberships, or financial records

## Failure atomicity

No live failure injection was performed because the approved endpoint has no safe failure-injection mechanism and the phase prohibits source/test changes. The correction's transaction and incomplete-fixture behavior were covered by the four focused fixture tests, including failed setup with no persisted identities and fail-closed handling of incomplete pre-existing identities.

## Browser authentication smoke

Passed using a real Chromium browser against the local PostgreSQL-backed server and a backend-issued synthetic session:

- dashboard loaded without redirecting to `auth.html`;
- Expenses section loaded;
- Create Expense entry point was present;
- authenticated page body rendered successfully;
- no Expense was created or reversed.

The temporary loopback server was stopped after the smoke test.

## Retained fixtures

The successful synthetic fixture pairs remain in the isolated `eazinvoice_test` database for the subsequent browser phase:

- browser-replay pair: users `usr_0014`, `usr_0015`; businesses `biz_0014`, `biz_0015`
- browser-smoke pair: users `usr_0016`, `usr_0017`; businesses `biz_0016`, `biz_0017`

They are synthetic, isolated, and contain no financial records. Their cleanup must be explicitly bounded after browser acceptance. Session tokens were not retained.

## Open browser gates

- Full authenticated Expense workflow: create, insufficient-cash rejection, detail, reversal, and workspace isolation.
- PostgreSQL restricted-role hardening remains a separate environment concern.
- Production deployment and Render verification remain unauthorized.

## Final verdict

**POSTGRESQL E2E FIXTURE ACCEPTED — AUTHENTICATED BROWSER GATE OPEN**

No source modifications, test modifications, staging, commit, push, deployment, or production database access occurred during acceptance.
