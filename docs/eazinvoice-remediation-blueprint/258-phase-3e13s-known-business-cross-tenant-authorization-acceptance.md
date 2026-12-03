# Phase 3E.13S — Known-Business Cross-Tenant Authorization Acceptance

## Final verdict

**BLOCKED — BETA-OWNER SESSION UNAVAILABLE; CROSS-TENANT DENIAL NOT EXECUTED**

The existing PostgreSQL fixtures and membership boundary were verified without database writes. The required beta-owner request against the alpha business could not be sent because the legitimate beta login attempt returned HTTP 401 with `fetch failed` and issued no session token. No fixture reprovisioning, authentication bypass, source change, cleanup, financial operation or deployment was performed.

## Database identity

- Database: `eazinvoice_test`
- Role: `eazinvoice_test_runtime`
- Server: local PostgreSQL `::1:5432`
- Fixtures: `usr_0020`, `usr_0021`, `biz_0020`, `biz_0021`
- Membership: `team_0005`
- State version: `44` before and after

## Membership preconditions

The authoritative state confirms:

- `team_0005` grants Alpha user `usr_0020` accountant access to Beta business `biz_0021`.
- Beta owner `usr_0021` has zero membership rows for Alpha business `biz_0020`.
- The intended negative actor and protected business are therefore correctly selected.

## Session attempt

The normal local `/auth/login` path was attempted for `phase3e13p-beta-owner@example.test`. It returned HTTP 401 with `fetch failed` and no token. Because the beta actor could not be authenticated through an existing legitimate mechanism, no request was made against Alpha accounting resources.

The persisted password credential is not available for this test identity, and the guarded E2E session endpoint is a fixture-provisioning path rather than a dedicated second-user session issuer. Reusing it with altered fixture roles could create or mutate records and was not attempted.

## Persistence safety

Fresh authoritative snapshots showed no change:

- State version: `44` → `44`
- Fixture user identities unchanged
- No provisioning or financial records created
- No cleanup or database writes performed

## Required next action

Provide or authorize a non-mutating local test-session mechanism for existing user `usr_0021`, such as a properly configured persisted test credential or narrowly scoped test-only session support. Then repeat only:

1. Authenticate `usr_0021`.
2. Request Alpha business `biz_0020` accounting resources.
3. Require workspace authorization rejection before any persistence.
4. Compare fresh PostgreSQL snapshots and confirm zero state delta.

Until that test runs, known-business cross-tenant isolation remains open. Unknown-business rejection and authorized Alpha access were verified in Report 257 but do not substitute for this scenario.
