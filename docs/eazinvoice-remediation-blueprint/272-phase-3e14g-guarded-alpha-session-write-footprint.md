# Phase 3E.14G — Guarded Alpha Session Write-Footprint Verification

## Final verdict

**GUARDED ALPHA SESSION WRITE MANIFEST READY — SESSION AUTHORIZATION REQUIRED**

The guarded endpoint cannot establish an Alpha session from existing records without first running its fixture-provisioning path. That path has a bounded, identifiable persistence footprint, but it is not zero-write. It was not executed in this phase.

## Baseline

- Branch: `main`.
- HEAD: `fc5b196942249c61cb953f96f94195718a44b4f3`.
- `HEAD == origin/main`.
- Staging index: empty.
- Database: `eazinvoice_test`, PostgreSQL 17.11.
- Alpha: `biz_0020`, actor `usr_0020`.
- Beta: `biz_0021`.
- Existing `exp_0012`, bank balance INR 17,850 and cash balance INR 500 preserved.
- No database writes, session provisioning, browser financial submissions or source/configuration changes occurred.

## Authentication call path

The local guarded route is `POST /__e2e__/session`. It requires test mode, the local-request guard and the configured E2E secret. The route calls `createE2eSession()`, which calls `store.createE2eFixture()` before creating session tokens.

The fixture path is transactional through the PostgreSQL persistence adapter's `mutateState` mechanism. It creates the fixture records in one authoritative state mutation, then returns Alpha and Beta tokens. It is not a read-only login to the existing `usr_0020` record.

## Exact persistent footprint if authorized

### PostgreSQL state records

The fixture input used by the guarded endpoint can create exactly these new record classes:

| Table / state collection | Operation | Expected rows | Scope / purpose |
|---|---|---:|---|
| `eazinvoice_users` | insert | 2 | Alpha `usr_0020`-equivalent owner and Beta owner identities; exact generated IDs are not known before execution |
| `eazinvoice_businesses` | insert | 2 | One business for each generated owner |
| `eazinvoice_subscriptions` | insert | 2 | One active E2E subscription per generated business/owner |
| `eazinvoice_team_members` | insert | 1 | Beta business membership for the Alpha identity, as defined by the fixture contract |
| Business-audit state/table | insert | 1 | `team.sub_user_created` audit event emitted by team-member creation |

**Maximum new PostgreSQL rows identified: 8.** The exact generated user/business/subscription/team/audit IDs are runtime values and cannot be invented in advance. Existing records are conflict-checked; a complete idempotent replay should not create duplicate fixture rows.

The persistence adapter writes the authoritative state transactionally. This is a state synchronization operation, not a financial posting. It must not alter ledgers, categories, bank accounts, expenses, journals, journal lines, financial events, opening balances, accounting periods, or reports.

### Local session persistence

`createSessionStore()` writes the returned tokens to the local `eazinvoice-sessions.json` file under the configured data directory:

- 2 in-memory/session-file entries: Alpha token and Beta token.
- Token values are generated at runtime and cannot be predetermined.
- This is local authentication state, not PostgreSQL financial state.

## Financial write boundary

The required financial write maximum remains **0** for this session-only phase. The following must remain unchanged:

- Alpha `exp_0012` and its journal/reversal evidence.
- Bank `bacc_0013` / ledger `acct_0153`, INR 17,850.
- Cash `bacc_0014` / ledger `acct_0154`, INR 500.
- Alpha categories and ledger identities.
- All Beta financial and accounting records.

## Zero-write alternatives

No zero-database-write path was found in the current guarded endpoint. Existing browser session state could be reused only if a valid Alpha token already exists in the running server's session store and local session file. The current controlled verification did not assume that state and did not invoke the endpoint.

The endpoint's current contract does not accept an existing user/business ID as a read-only session request; it always enters fixture provisioning first. Therefore authenticated read-only Expense navigation cannot be completed under the prior zero-write authorization.

## Proposed session-only execution plan

If separately authorized:

1. Snapshot the database identity, financial digest, Alpha/Beta record counts and local session-file metadata.
2. Invoke the guarded local endpoint once with the approved Alpha/Beta fixture contract.
3. Verify the exact eight-row maximum and the two local session entries.
4. Verify returned Alpha identity and business context, then use only the Alpha token for browser navigation.
5. Check Expense list, existing `exp_0012`, categories, funding accounts and reporting without submitting forms.
6. Verify Beta and all financial digests remain unchanged.
7. Stop immediately on any financial mutation, unexpected table/row, business mismatch, or fixture duplication.

No Expense write, reversal, negative test, category change, ledger initialization, migration, cleanup, commit, push or deployment is included.

## Required authorization

Authorize only the identified session/fixture footprint: at most 8 new PostgreSQL state rows plus 2 local session-file entries, with financial writes fixed at 0. The authorization should identify whether the generated fixture IDs are acceptable and should preserve `biz_0020`, `biz_0021`, `exp_0012`, all ledgers, balances and financial records.

## Final output

- Phase: `3E.14G`.
- Database: `eazinvoice_test`.
- Actor: `usr_0020` target / generated fixture owner path.
- Business: `biz_0020` target / generated fixture business path.
- Exact auth persistence maximum: 8 PostgreSQL state rows plus 2 local session-file entries.
- Financial write maximum: 0.
- Database writes performed: 0.
- Source changes: none.
- Staging: empty.
- Commit: not performed.
- Push: not performed.
- Deployment: not performed.
- Report: `272-phase-3e14g-guarded-alpha-session-write-footprint.md`.

**GUARDED ALPHA SESSION WRITE MANIFEST READY — SESSION AUTHORIZATION REQUIRED**
