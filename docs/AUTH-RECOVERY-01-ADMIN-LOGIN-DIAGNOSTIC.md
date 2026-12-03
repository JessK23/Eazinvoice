# AUTH-RECOVERY-01 — Administrator Login Diagnostic

Status: `AUTH-RECOVERY-01 DIAGNOSED — CONFIGURATION OR LOGIN DEFECT`

## Finding

The account was not deleted from the configured PostgreSQL database. A read-only query found one normalized match for `info@eazinvoice.com`:

- account status: `active`
- email verified: `true`
- administrator flag in PostgreSQL row: `false`
- redacted user ID: `usr_0037…`
- matching PostgreSQL team membership: none

The local application configuration is the mismatch:

- `.env` `DATABASE_URL`: local PostgreSQL at `localhost:5432`, database `eazinvoice`
- `.env` `EAZINVOICE_STORAGE`: `json`
- local JSON state: 2 users, 2 businesses, 1 membership, zero matching `info@eazinvoice.com` users
- Supabase configuration: present
- localhost port 3001: no listening process was present during inspection

Therefore, when the local application is started with the current configuration, its `createStore()`/JSON authority is used for authentication. `getUniqueUserByEmail()` searches that JSON-backed runtime store, not the PostgreSQL row. The login/OTP route then reports the normal unregistered-user result when that lookup returns no match.

## Authentication trace

`apps/web/auth.js` posts to the current origin. The server's `/auth/email-otp/request` and `/auth/login` handlers call `getUniqueUserByEmail(api, email)`, which calls `api.getUsersByEmail()`. Email normalization is trim + lowercase in the store. Database lookup errors are mapped separately to `IDENTITY_RESOLUTION_FAILED`; the observed “not registered” path represents an empty active-store lookup, not a PostgreSQL connection error.

## Recent-change review

The working tree contains extensive unrelated changes, including `apps/api/src/server.js` and `apps/api/src/store.js`, so automatic reversion would be unsafe. `apps/web/auth.js` was not modified by the recent KYC preview work. The KYC changes do not explain deletion of the administrator row.

## Data integrity

The read-only diagnostic used parameterized `SELECT` statements only. It reported PostgreSQL aggregate counts of 38 users, 38 businesses and 1 membership, with one matching administrator email. No passwords, OTPs, tokens, connection strings or full identifiers were emitted. No records were modified.

## Root-cause classification

Classification: **D — Existing account present in the expected PostgreSQL database but absent from the active local JSON database**, with a local configuration/authority mismatch. The localhost API was not running at inspection time, so the exact prior process that displayed the message cannot be independently reproduced.

## Safest correction

Do not recreate or delete the account. First choose and explicitly configure the intended local identity authority:

1. For a PostgreSQL-authoritative local run, use the approved PostgreSQL storage/session configuration and verify the complete identity/membership prerequisites before login testing.
2. For a JSON-local run, restore/import the local state only from an approved backup or fixture after confirming ownership and data provenance.

Do not copy production records into local JSON, change admin flags, or alter memberships as an ad hoc fix. After an approved configuration correction, start the local server and perform a normal read-only login-flow diagnostic.

## Evidence and commands

- `netstat -ano | Select-String ':3001'` — no listener found.
- Redacted `.env` metadata inspection — local PostgreSQL target, `EAZINVOICE_STORAGE=json`.
- `node scripts/auth-recovery-01-readonly.mjs` — parameterized read-only PostgreSQL account/aggregate query.
- Local `data/eazinvoice-data.json` inspection — no matching email; no writes.
- Source inspection of `apps/api/src/server.js`, `apps/api/src/store.js`, `apps/api/src/persistence.js` and `apps/web/auth.js`.

Production and account state remain unchanged. KYC work remains paused pending owner approval of the identity-authority correction.
