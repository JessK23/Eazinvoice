# Phase 3E.13U — Final Independent Cross-Tenant Accounting Security Acceptance

## Final verdict

**KNOWN-BUSINESS CROSS-TENANT DENIAL ACCEPTED — LIVE SECURITY GATE CLOSED**

The authenticated Beta actor was independently verified, authorized access to Beta succeeded, access to the valid but unauthorized Alpha business was rejected twice, and the unknown-business control also failed closed. No source, fixture, accounting or database changes occurred during the acceptance run.

## Baseline and database

- Branch: `main`
- Expected source baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Database: `eazinvoice_test`
- Role: `eazinvoice_test_runtime`
- PostgreSQL: `17.11` on local `::1:5432`
- Staging: unchanged and empty before the phase

The uncommitted Phase 3E.13T `server.js` correction was preserved and used; it was not modified during this phase.

## Fixture and membership matrix

| Fixture | Identity |
|---|---|
| Alpha user | `usr_0020` |
| Beta user | `usr_0021` |
| Alpha business | `biz_0020`, owned by Alpha |
| Beta business | `biz_0021`, owned by Beta |
| Subscriptions | `sub_0009`, `sub_0010` |
| Membership | `team_0005`, Alpha accepted into Beta |
| Beta membership in Alpha | None |

The accepted membership relationship was verified before testing. Beta had zero membership rows for Alpha.

## Independent session verification

The guarded local E2E session replay issued distinct tokens without reprovisioning:

- Alpha token `/me`: HTTP 200, actor `usr_0020`.
- Beta token `/me`: HTTP 200, actor `usr_0021`.
- Actor contexts were distinct; no token or session leakage was observed.

## Safe endpoint

The selected endpoint was:

`GET /accounting/event-ledger?businessId=...`

This path uses the corrected shared business-authorization boundary and reads the loaded accounting state. It does not call `requireAccountingAuthority`, `ensureDefaultAccounts`, or the write-on-read `/accounting/accounts` path. `/accounting/accounts` was intentionally not used.

## Live results

| Request | Result |
|---|---|
| Beta → Beta `biz_0021` | HTTP 200; response scope `biz_0021` |
| Beta → Alpha `biz_0020` | HTTP 403, `Business workspace access denied` |
| Repeated Beta → Alpha request | HTTP 403 |
| Alpha → Alpha control | HTTP 200 |
| Beta → unknown `biz_9999` | HTTP 403, `Business workspace access denied` |

The Beta → Alpha response returned no Alpha accounting data and did not fall back to another workspace.

## Zero-side-effect evidence

Fresh authoritative snapshots before and after the requests were identical:

- State version: `46` throughout.
- Relevant-state digest: unchanged across all negative-request snapshots.
- Users, businesses, subscriptions and membership: unchanged.
- Ledger, migration, financial-year, bank/cash, category, Expense, journal, journal-line and reversal state: unchanged.

No accounting initialization, migration, financial posting, cleanup or fixture provisioning occurred.

## Regression checks

- Focused E2E fixture, workspace authorization, accounting-scope and ledger-identity tests: **20 passed, 0 failed**.
- `node --check apps/api/src/server.js`: passed.
- `git diff --check`: passed; only existing line-ending warnings were reported.

## Remaining Expense gate

The cross-tenant security gate is closed. Expense financial acceptance remains separate and still requires explicit authorization for accounting initialization, categories, bank/cash funding, posting, reversal, reporting and browser workflows. Historical Migration 025 concerns remain separate and unresolved.

No staging, commit, push or deployment was performed.
