# Phase 3E.14Y — Test-Only PostgreSQL RLS Fixture Bootstrap

## Final verdict

**BLOCKED — EXISTING RLS POLICY CANNOT SUPPORT SAFE BOOTSTRAP**

No source or database correction was applied. The requested test-only bootstrap cannot be implemented within the stated safety boundary because the first required persistence target, `eazinvoice_state_documents`, is protected by an explicit service-only RLS policy. The policy does not accept a business context; it accepts only the service RLS bypass setting.

Adding that setting to the test harness would be a privileged RLS bypass, which this phase explicitly prohibits. A database role change or policy change would likewise exceed the authorized scope.

## Repository baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`.
- Branch: `main`.
- HEAD: `fc5b196942249c61cb953f96f94195718a44b4f3`.
- Staging index: empty.
- Existing modified/untracked work: preserved.
- Reports 287, 288, and 290 reviewed.

## Exact failure and root cause

Phase 3E.14V reached the first `saveStateToPostgresWithinTransaction()` write and PostgreSQL returned:

`new row violates row-level security policy for table "eazinvoice_state_documents"`

Migration `022_production_data_integrity_rls.sql` defines:

- `eazinvoice_state_documents` RLS enabled and forced;
- policy `eazinvoice_state_documents_service_only`;
- `USING (eazinvoice_rls_bypass())`;
- `WITH CHECK (eazinvoice_rls_bypass())`.

Unlike tenant tables, this table has no `business_id` column and cannot be authorized by `app.business_id`. The normal PostgreSQL persistence path explicitly sets `app.rls_bypass=true` inside its transaction before loading/saving the state document. The test-only shared harness starts a raw transaction and intentionally does not set that privileged context, so the first state write is rejected.

## Bootstrap sequence

The intended setup order is:

1. Create the synthetic users/businesses through the guarded fixture operation.
2. Initialize canonical ledgers.
3. Create operational bank and cash ledgers/accounts.
4. Create the Expense category linked to the captured ledger ID.
5. Create the October 2026 period and balanced opening journal.

The first step persists the authoritative state document before a business-scoped state can exist. Therefore, a business context cannot safely authorize the initial state-document write under the current policy.

## Correction decision

No implementation was made because every apparent fix violates the phase boundary:

- setting `app.rls_bypass=true` would introduce the prohibited privileged RLS bypass;
- changing the state-document policy would be a production RLS change;
- changing the database role would broaden database authority;
- direct SQL fixture insertion would bypass the supported application setup path;
- supplying a fabricated business context would be unauthorized and invalid before the business exists.

The Phase 3E.14U shared transaction integration remains intact and was not changed. Its queue, `flush()`, advisory-lock, rollback-only, and direct-save behavior remain available for a future approved solution.

## Security and transaction assessment

- Production RLS: unchanged.
- Tenant isolation: no regression introduced.
- Privileged RLS bypass: not introduced.
- Shared transaction: source-level contract remains intact.
- Independent transaction/commit: none introduced.
- Real fixture setup: not executed.
- Real measurement: not executed.
- Database writes: 0.

The existing Phase 3E.14V failure rolled back and its independent post-check found no Phase 3E.14V records. This phase performed no database connection or write.

## Verification

The relevant source and migration inspection confirms the blocker. Previously completed focused verification remains applicable:

- Phase 3E.14U shared transaction/harness tests: 7 passed.
- Expense accounting/category regressions: 15 passed.
- Syntax and diff checks: passed.

No new test was added because no safe implementation exists within this package’s authorization boundary.

## Remaining limitation and required decision

The next action must be a separately approved architectural/security decision for the bootstrap boundary. It should choose one of:

1. a narrowly scoped, audited service-context bootstrap path that does not expose or weaken production request authorization;
2. a disposable staging/test database policy specifically designed for fixture bootstrap; or
3. a supported application provisioning path that creates the initial state document under the existing service authority.

Any selected option must preserve the service-only state-document policy and tenant isolation. After that decision is implemented and independently accepted, the rollback-only measurement can be authorized again.

## Final output

PHASE: `3E.14Y`  
RLS ROOT CAUSE: initial state-document persistence requires service-only `app.rls_bypass`; the shared test harness supplies no such context  
BOOTSTRAP SEQUENCE: fixture identity → canonical ledgers → bank/cash → category → period/opening journal  
SOURCE FILES CHANGED: none  
TEST-ONLY CONTEXT: blocked  
PRODUCTION RLS: unchanged  
TENANT ISOLATION: no regression introduced  
SHARED TRANSACTION: preserved  
FOCUSED TESTS: prior Phase 3E.14U results remain 7 harness + 15 Expense regressions passed  
EXPENSE REGRESSIONS: prior accepted results preserved  
REAL MEASUREMENT: not executed  
PERSISTENT DATABASE WRITES: 0  
STAGING: empty  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
REPORT: `291-phase-3e14y-test-only-rls-bootstrap.md`
