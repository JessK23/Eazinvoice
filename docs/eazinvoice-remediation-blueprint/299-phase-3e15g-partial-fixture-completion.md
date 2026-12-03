# Phase 3E.15G — Guarded Partial-Fixture Completion

## Final verdict

**PARTIAL-FIXTURE COMPLETION IMPLEMENTED — VALIDATION READY**

The test-only E2E fixture path can now reuse two compatible existing users and complete missing dependencies without overwriting users or silently repairing conflicts. The default incomplete-fixture rejection remains unchanged for ordinary and untrusted callers. No database measurement or database write was performed.

## Root cause

`createE2eFixtureLocal` treated any existing requested user as evidence of an incomplete fixture and rejected the operation unless the entire fixture was already complete. That was safe against duplicates, but prevented guarded completion when the users were valid existing prerequisites and all related fixture records were absent.

## Guarded completion design

The new completion path requires all of the following:

- `allowPartialExistingUsers: true`;
- `testOnly: true`;
- trusted caller identifier `guarded-e2e-session`;
- non-production environment;
- both requested users present and compatible;
- active, verified, company-type user records with ordinary user role;
- no conflicting memberships;
- no conflicting business ownership.

It reuses the existing users and owner-compatible business prerequisites, then creates only missing subscriptions and the expected membership. Existing complete fixtures still replay idempotently. Incompatible identities, ownership conflicts and memberships fail closed.

The only application caller supplying this internal option is the already guarded local E2E session path. The option is not derived from request-body input and is not exposed as a user-controlled authorization switch.

## Manifest

The source-reconciled manifest remains 39 total records:

- 2 existing compatible users;
- 37 missing logical records in the original explicit component list;
- 20 canonical ledger accounts;
- 2 operational ledgers;
- 2 bank/cash records;
- 1 category;
- 1 accounting period;
- 1 opening-balance set;
- 1 journal;
- 3 journal lines;
- 1 period-history record.

The completion path itself only addresses the identity/business/subscription/membership prerequisite portion. Accounting initialization, bank/cash setup, category creation and opening-balance posting remain separate setup operations in the guarded transaction sequence.

Business IDs must be verified from the actual state during the next validation. The store may derive owner-compatible business prerequisites when loading users; the implementation does not rename an existing persisted business merely to force an expected identifier.

## Transaction and write-budget integration

The path runs through the existing persistence mutation boundary. When used with the PostgreSQL shared transaction, all resulting persistence is routed through the externally owned transaction, serialized queue and `flush()` path. The Phase 3E.15C write footprint and explicit ceiling remain in force; no logical-record count is treated as a physical-write ceiling.

## Security and tenant isolation

- No production activation is permitted.
- No RLS policy, grant, role or service-context change was made.
- No HTTP caller can set the trusted completion option.
- Existing normal incomplete-fixture rejection remains covered.
- Existing tenant and ownership checks remain unchanged.

## Verification

Focused fixture and harness tests: **18 passed, 0 failed**.

Selected authentication, ownership, tenant-isolation, PostgreSQL harness, ledger, Expense accounting, Expense reporting and Expense Web regressions: **57 passed, 0 failed**.

`git diff --check` passed. Syntax checks passed for `store.js` and `server.js`.

No real database measurement was run. No database writes occurred.

## Remaining blockers and readiness

The next Phase 3E.15D attempt must use a fresh read-only baseline and explicitly verify:

1. the actual Alpha and Beta business IDs;
2. all 37 missing logical records and their dependencies;
3. the corrected setup sequence and physical write budget;
4. opening-balance ownership and balance correctness;
5. rollback and independent post-rollback state.

Because the manifest changed from the original 38-effect description and the partial path is new, Phase 3E.15D requires explicit reconfirmation before database mutation. The previously unused `0/1` attempt remains available but was not consumed here.

## Final output

PHASE: `3E.15G`  
EXISTING USERS: `2`  
NEW REQUIRED RECORDS: `37`  
PARTIAL COMPLETION: implemented  
IDEMPOTENCY: pass  
TRANSACTION CONTAINMENT: preserved and covered by existing harness path  
WRITE CEILING: enforced by Phase 3E.15C mechanism  
TENANT ISOLATION: pass in selected regressions  
FOCUSED TESTS: `18 passed`  
EXPENSE REGRESSIONS: included in `57 passed` selected regressions  
DATABASE WRITES: `0`  
MEASUREMENT: not executed  
SOURCE FILES CHANGED: `apps/api/src/store.js`, `apps/api/src/server.js`, `tests/e2e-session-fixture.test.js`  
STAGING: unchanged  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
REPORT: `299-phase-3e15g-partial-fixture-completion.md`  
FINAL VERDICT: **PARTIAL-FIXTURE COMPLETION IMPLEMENTED — VALIDATION READY**
