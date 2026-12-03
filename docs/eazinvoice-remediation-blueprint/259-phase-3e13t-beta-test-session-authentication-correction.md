# Phase 3E.13T — Beta Test-Session Authentication Diagnosis and Targeted Correction

## Final verdict

**BETA TEST SESSION VERIFIED — READY FOR INDEPENDENT CROSS-TENANT ACCEPTANCE**

The beta session failure was isolated to the local test harness. The process inherited Supabase OTP configuration, causing the normal login path to attempt an external OTP dependency and return HTTP 401 with `fetch failed`. The accounting, RLS and Expense implementations were not implicated.

## Baseline and environment

- Branch: `main`
- HEAD/origin baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Database: `eazinvoice_test`
- Role: `eazinvoice_test_runtime`
- PostgreSQL: 17.11 on local `::1:5432`
- Fixtures: `usr_0020`, `usr_0021`, `biz_0020`, `biz_0021`, `team_0005`

## Root cause

The local test process inherited Supabase email-OTP settings. Because the server defaulted `useSupabaseEmailOtp` from those settings, authentication attempted an external provider dependency. The resulting network failure was surfaced as `fetch failed`, rather than as a credential or workspace-authorization result.

The existing local OTP path works when selected explicitly with the process-local `useSupabaseEmailOtp: false` option. No environment file or persistent configuration was changed.

## Targeted correction

File changed: `apps/api/src/server.js`

The guarded local `POST /__e2e__/session` response now issues an independent `betaToken` for the existing beta fixture user in addition to the existing owner token. This is limited to the already guarded local E2E endpoint, which requires test environment settings, a local request, and the E2E secret. It does not create an impersonation route, alter production authentication, change memberships, or change accounting behavior.

The existing fixture mutation remains idempotent. Replaying the exact complete fixture returned HTTP 201 and did not change the persisted state version or fixture identities.

## Live session verification

Against the isolated PostgreSQL-backed application:

- Alpha token `/me`: HTTP 200, actor `usr_0020`.
- Beta token `/me`: HTTP 200, actor `usr_0021`.
- Actor contexts: distinct and correctly bound.
- Alpha accepted membership in Beta: preserved through `team_0005`.
- Beta membership in Alpha: zero rows.
- PostgreSQL state version: `46` before and after corrected replay.
- Fixture IDs: unchanged.

The normal OTP-login diagnostic before the correction advanced the state version from 44 to 46 because the ordinary login path persists `emailVerified=true`. That path was not used for the corrected verification. The corrected idempotent E2E replay caused no state change.

## Regression and safety checks

- Focused fixture, workspace-authorization, accounting-scope and ledger-identity tests: **20 passed, 0 failed**.
- `node --check apps/api/src/server.js`: passed.
- `git diff --check`: passed; only pre-existing line-ending warnings were reported.
- Database writes during corrected verification: none.
- Fixture provisioning: none; existing complete fixture replay only.
- Accounting initialization, Expense posting, journals, migrations and cleanup: none.
- Staging, commit, push and deployment: none.

## Remaining gate

Phase 3E.13S must now independently use the beta token to request Alpha business `biz_0020` accounting resources and confirm rejection before persistence, with a fresh before/after PostgreSQL comparison. This report does not claim that cross-tenant denial has passed.
