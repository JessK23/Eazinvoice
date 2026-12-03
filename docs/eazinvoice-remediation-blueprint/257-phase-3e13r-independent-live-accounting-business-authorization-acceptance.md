# Phase 3E.13R — Independent Live Accounting Business Authorization Acceptance

## Final verdict

**LIVE SECURITY ACCEPTANCE INCOMPLETE — KNOWN-BUSINESS NEGATIVE ACTOR SESSION UNAVAILABLE**

The isolated PostgreSQL identity was verified and the available non-mutating authorization paths were exercised. Authorized owner access and unknown-business fail-closed behavior passed with no observed PostgreSQL state delta. The required negative test using the beta owner against the alpha business could not be executed safely because the persisted fixture does not expose a usable password credential and no separate non-mutating beta session endpoint is available.

## Database identity

- Database: `eazinvoice_test`
- Role: `eazinvoice_test_runtime`
- Server: local PostgreSQL `::1:5432`
- PostgreSQL: `17.11`
- Fixture identities: `usr_0020`, `usr_0021`, `biz_0020`, `biz_0021`, membership `team_0005`

## Fixture and membership verification

The authoritative state contained both users and businesses with the expected owners. `team_0005` grants `usr_0020` active accountant access to `biz_0021`; therefore owner access from `usr_0020` to `biz_0021` is authorized and was not treated as a negative case. `usr_0021` → `biz_0020` is the required known-business isolation case, but a safe second-user session could not be established.

## Live checks performed

The existing fixture was replayed only through the guarded E2E session mechanism to obtain the owner session. No new logical fixture records were created. The following non-mutating checks were executed through the local authenticated application:

| Check | Result |
|---|---|
| Owner reads own `/accounting/event-ledger` for `biz_0020` | HTTP 200 |
| Owner reads authorized `/accounting/event-ledger` for `biz_0021` | HTTP 200 |
| Owner reads own Expense categories | HTTP 200 |
| Owner reads authorized beta Expense categories | HTTP 200 |
| Unknown `biz_9999` accounting read | HTTP 403, `Business workspace access denied` |
| Unknown `biz_9999` category read | HTTP 403, `Business workspace access denied` |
| Unknown-business category write | HTTP 403 before persistence |
| Unauthenticated category read | HTTP 401 |
| Beta owner requesting alpha business | Not run; session unavailable |

## State-delta verification

Fresh authoritative PostgreSQL snapshots before and after the checks were stable:

- Users: 21 → 21
- Businesses: 21 → 21
- Subscriptions: 10 → 10
- Team members: 5 → 5
- Ledger accounts: 152 → 152
- Bank accounts: 12 → 12
- Expense categories: 0 → 0
- Expenses: 8 → 8
- Financial years: 0 → 0

No unauthorized accounting or financial records were created or modified by the executed checks.

## Deliberately skipped endpoint

`GET /accounting/accounts` was not called. Its implementation invokes `requireAccountingAuthority`, which can perform accounting-authority initialization during a read. Calling it would violate this phase’s read-only boundary unless a separately approved non-mutating path is provided.

## Evidence limitations and prerequisites

1. Establish a legitimate, non-mutating session for `usr_0021`, or provide an approved test-only authentication mechanism that does not provision or modify database records.
2. Repeat the known-business denial test for `usr_0021` → `biz_0020` and confirm zero state changes.
3. Independently verify any authorized `/accounting/accounts` behavior only after its write-on-read contract is addressed or explicitly authorized.

No source, configuration, schema, fixture, financial, staging, commit, push or deployment changes were made.

## Final classification

**SOURCE AND PARTIAL LIVE AUTHORIZATION EVIDENCE ACCEPTED — FULL LIVE SECURITY ACCEPTANCE BLOCKED BY MISSING SECOND-ACTOR SESSION.**
