# Phase 3E.16Y — Authoritative Read-Only Baseline Inspector

## Scope

Implemented local test tooling only. No API route, production configuration, RLS policy, grant, fixture, financial record, migration, commit, push, or deployment was changed.

## Implementation

Added `scripts/postgres-readonly-baseline-inspector.mjs`.

The inspector:

- uses the existing PostgreSQL transaction/context helper;
- establishes `app.business_id` and `app.actor_user_id` for `biz_0020` / `usr_0020`;
- performs only SELECT queries;
- calculates bank and cash balances from posted journal lines tied to the persisted bank-account ledger identities;
- checks tenant-scoped journal, journal-line and Expense counts;
- verifies database and runtime-role identity;
- fails closed if the protected global state version is not visible under the approved context;
- does not use `app.rls_bypass` or any new privilege.

Added `tests/postgres-readonly-baseline-inspector.test.js`.

## Automated validation

Focused tests: **2 passed, 0 failed**.

The tests confirm the inspector is SELECT-only, uses tenant context, does not contain RLS bypass logic, and fails closed when the state version is unavailable.

## Live baseline status

The inspector was not run against local PostgreSQL from this restricted execution environment. Consequently, it has not established the live ₹17,850/₹500 balances, state version 60, or the Report 317 counts. The tool is intentionally designed to return a failure rather than fabricate a passing baseline when forced RLS hides the service-only state document.

## Verdict

**IMPLEMENTATION READY — LIVE BASELINE STILL NO-GO.**

Run the inspector from the permitted Windows PowerShell environment using the verified `eazinvoice_test` connection. Only a PASS from that run can unblock further acceptance; no financial acceptance retry is authorized by this phase.

