# Phase 3E.14X — Render PostgreSQL Architecture and Configuration Verification

## Executive summary

The repository is designed to use PostgreSQL as the authoritative production state and accounting store when `EAZINVOICE_STORAGE=postgres` and `DATABASE_URL` are configured. `createServerAsync()` validates PostgreSQL connectivity and the required schema migration before constructing the PostgreSQL persistence adapter.

The Render dashboard evidence confirms that a `DATABASE_URL` environment variable exists, but this workspace cannot independently verify its destination, the deployed environment flags, the active revision, or the production database contents. Production storage configuration is therefore not fully verified.

The local Phase 3E.14V failure is explained by the test fixture bootstrap path: the runtime test role reached `eazinvoice_test`, but the first state-document write was rejected by RLS before a business context existed. This is a bootstrap/test-fixture context problem, not evidence that PostgreSQL is merely a cache or that Expense accounting should use JSON.

## Repository baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`.
- Branch: `main`.
- HEAD: `fc5b196942249c61cb953f96f94195718a44b4f3`.
- Staging index: empty.
- Existing modified and untracked work: preserved.
- No source, database, environment, deployment, or Git changes were made.

## PostgreSQL and storage configuration

| Setting | Source behavior | Production implication | Test implication |
|---|---|---|---|
| `EAZINVOICE_STORAGE` | `resolveStorageMode()` accepts `memory`, `json`, or `postgres`; production defaults to PostgreSQL but production validation requires the explicit PostgreSQL mode. | Must be `postgres`. | Must be explicitly set to `postgres` for PostgreSQL-backed acceptance; otherwise development defaults to JSON. |
| `DATABASE_URL` | Used by the `pg` pool and PostgreSQL state/accounting adapters. | Required; destination is not visible from source or the supplied dashboard screenshot. | Must point to the isolated test database, not the normal local/production database. |
| `EAZINVOICE_POSTGRES_SSL_REQUIRED` | Production validation requires it to be truthy; the PostgreSQL pool builds SSL settings from it and related SSL variables. | Required for the intended Render production posture. | May differ for local PostgreSQL according to the approved test environment. |
| `EAZINVOICE_CORE_TABLE_SYNC` | Enables the JSON/runtime adapter’s asynchronous core-table synchronization when set to `1`, `true`, `yes`, or `on`. | Not required when PostgreSQL is the selected state authority. | Enabling it in JSON mode creates a mixed/dual-write projection and should not be confused with PostgreSQL-authoritative testing. |
| `EAZINVOICE_DATA_DIR` / `DATA_DIR` | Used by local JSON/document storage resolution, not as the PostgreSQL accounting authority. | Persistent document storage is a separate Render disk concern. | JSON mode can create misleading local-only browser results. |
| `NODE_ENV` / `EAZINVOICE_ENV` | Determines production validation and storage defaults. | Must describe the deployed production runtime consistently. | Must be explicit in test startup to avoid accidental JSON fallback. |

The repository has no `render.yaml` in the inspected root. Deployment documentation specifies dashboard-managed commands: `npm ci`, `npm run deploy:render-predeploy`, and `npm start`.

## Authoritative storage architecture

When PostgreSQL mode is selected:

1. `createServerAsync()` validates the database connection and required schema migration.
2. `createPostgresPersistenceAdapter()` loads authoritative state from `eazinvoice_state_documents` and persists through `postgres-state.js`.
3. A state save updates the serialized state document, indexed JSON records, normalized core tables, normalized financial tables, divergence checks, and audit metadata inside the authoritative transaction.
4. Failure rolls the transaction back.

The state model contains users, businesses, memberships, invoices, Expenses, Expense categories, bank accounts, periods, opening balances, journals, journal lines, reversals and audit/history collections. Normalized tables are synchronized from that state and are used by PostgreSQL accounting/reporting paths. The serialized state document is a compatibility representation within the migration architecture; it is not a JSON-file fallback when PostgreSQL mode is selected.

When PostgreSQL mode is not selected, development defaults to JSON storage. In that mode, `EAZINVOICE_CORE_TABLE_SYNC` can asynchronously mirror state into PostgreSQL core tables. That mirror is not equivalent to making PostgreSQL the authoritative transactional state store.

## `EAZINVOICE_CORE_TABLE_SYNC`

The setting enables `createCoreTableSyncPersistenceAdapter()`. It schedules `syncCoreTablesFromState()` after runtime/JSON persistence and updates selected normalized core projections. It can affect business, subscription, invoice, purchase-order, payment and related core tables, depending on the synchronized collections.

It does not by itself select PostgreSQL as the authoritative state adapter, does not replace `createPostgresPersistenceAdapter()`, and does not establish transactional coupling between a JSON write and the asynchronous mirror. It should therefore be disabled for a clean PostgreSQL-authoritative acceptance run unless the specific dual-write behavior is being tested. It is not a substitute for `EAZINVOICE_STORAGE=postgres`.

## Expense accounting flow

The source path is backend-authoritative:

authenticated request → workspace/business authorization → Expense validation → category/ledger and funding-account resolution → accounting-period validation → atomic journal/event posting → PostgreSQL state and normalized financial persistence → API readback.

The inspected implementation includes backend validation for business ownership, category ledger mapping, zero-tax scope, currency/payment-account constraints, cash sufficiency, idempotency, balanced journals, reversal reasons, reconciliation protection, and transaction rollback. Expense and reversal operations use the store’s authoritative mutation path in PostgreSQL mode.

The source review does not constitute live Render verification. Production persistence, restart durability, live RLS behavior, and deployed revision remain unverified from this workspace.

## Local versus Render comparison

| Area | Local `eazinvoice_test` | Intended Render production |
|---|---|---|
| Engine | PostgreSQL 17.11 verified locally | Dashboard reports PostgreSQL 17; live connection not verified here |
| State authority | Explicit test connection can select PostgreSQL mode | Must set `EAZINVOICE_STORAGE=postgres` and valid `DATABASE_URL` |
| Schema | Required migration checks exist | Pre-deploy migration and startup schema guard are documented requirements |
| RLS | Active; initial state-document write rejected for the test role without bootstrap context | Live policy/context behavior not verified |
| Fixture setup | `/__e2e__/session`/shared fixture bootstrap requires a safe initial context | Production user/business creation path must be verified separately; no production test was run |
| JSON fallback | Possible when storage mode is omitted in development | Must be excluded by production validation |

## RLS bootstrap assessment

Phase 3E.14V used the correct local test database and runtime role. The first persistence write failed with `new row violates row-level security policy for table "eazinvoice_state_documents"`. The failure happened before any business existed, so a normal business-scoped RLS context could not yet be supplied.

The evidence supports **fixture bootstrap design / local test-context blocker** as the immediate classification. It does not prove the Render production path has the same failure because no production connection or request was executed. It also does not justify disabling RLS, broadening role privileges, or inserting setup data directly.

The earlier Phase 3E.14W idea remains necessary only if it means a narrowly scoped, test-only bootstrap context correction. The broader previously proposed RLS/ledger ownership correction is not indicated by this diagnostic; `business_id` remains the authoritative application/RLS boundary from the accepted architecture work.

## Verified facts versus unverified production details

Verified from source/local evidence:

- PostgreSQL is the intended production state and accounting authority when explicitly selected.
- Production validation requires PostgreSQL mode, `DATABASE_URL`, SSL-required configuration, and strong production secrets/allowlists.
- Startup checks the database and required migration before serving in PostgreSQL mode.
- `EAZINVOICE_CORE_TABLE_SYNC` is an asynchronous core projection/mirror option, not the primary accounting authority in PostgreSQL mode.
- Local `eazinvoice_test` is PostgreSQL 17.11 and its RLS rejected the first fixture state write.

Not verified here:

- The actual Render `DATABASE_URL` destination and role.
- Whether the deployed service has `EAZINVOICE_STORAGE=postgres`.
- Whether `EAZINVOICE_CORE_TABLE_SYNC` is enabled in Render.
- The deployed commit/revision, live schema state, RLS policies, restart persistence, or production accounting records.
- Production Expense/journal/balance durability.

## Recommended next action

Use one isolated PostgreSQL staging/test service—not production—to implement and independently verify a test-only bootstrap mechanism that establishes the minimum permitted RLS context for the first synthetic fixture state write. Then rerun the rollback-only footprint measurement against that isolated environment. Do not modify production configuration or use the paid Render production database for fixture creation.

## Final output

PHASE: `3E.14X`  
RENDER DATABASE: `eazinvoice-production-db` (dashboard-reported; not connected)  
DATABASE ENGINE: PostgreSQL 17 (dashboard-reported; local PostgreSQL 17.11 verified)  
DATABASE_URL: present in supplied Render screenshot; destination not independently verified  
LIVE CONNECTION DESTINATION: **NOT VERIFIED**  
AUTHORITATIVE ACCOUNTING STORE: PostgreSQL when `EAZINVOICE_STORAGE=postgres`; JSON is development fallback only  
EAZINVOICE_CORE_TABLE_SYNC: asynchronous core-table mirror/projection for runtime/JSON persistence; not the primary PostgreSQL authority  
EXPENSE POSTGRESQL PERSISTENCE: source path is PostgreSQL-authoritative in PostgreSQL mode; live production durability unverified  
LOCAL TEST STRATEGY: retain isolated PostgreSQL testing; add a narrowly scoped test-only RLS bootstrap context or use a disposable staging PostgreSQL service  
PHASE 3E.14W: **REQUIRED** for the test-only bootstrap blocker; no broad production RLS correction indicated  
NEXT ACTION: implement and independently verify the minimum test-only RLS bootstrap context, then repeat the single rollback-only measurement in an isolated non-production database  
DATABASE WRITES: `0`  
SOURCE CHANGES: none  
STAGING: empty  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
REPORT: `290-phase-3e14x-render-postgresql-architecture-verification.md`

## Final verdict

**PRODUCTION STORAGE CONFIGURATION REQUIRES VERIFICATION**
