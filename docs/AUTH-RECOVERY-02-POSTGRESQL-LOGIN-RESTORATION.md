# AUTH-RECOVERY-02 — PostgreSQL Login Restoration

Status: `AUTH-RECOVERY-02 PARTIAL — LOGIN LOOKUP RESTORED, DATABASE SCHEMA BLOCKS STARTUP`

## Root cause and correction

The local configuration was changed from `EAZINVOICE_STORAGE=json` to `EAZINVOICE_STORAGE=postgres` in `.env`, because the confirmed administrator record is in the local PostgreSQL database. The authentication lookup was also extended to use the PostgreSQL identity repository's normalized `findUserByEmail()` path when PostgreSQL storage is selected. The existing JSON state was not modified.

The lookup now resolves one matching account for `info@eazinvoice.com`:

- active account
- email verified
- normalized email match
- redacted user ID `usr_0037…`

## Authorization findings

The account is not marked as a platform administrator in PostgreSQL. It has no active team membership, but it is associated with one owned business. These are separate authorities; no admin role or membership was granted.

PostgreSQL aggregate observations were 38 users, 38 businesses and 1 team membership. No confidential record contents were emitted.

## Startup result

The local API could reach PostgreSQL after the corrected configuration was applied, but startup stopped at the existing schema readiness gate:

```text
Postgres schema is not compatible. Required migration 025_accounting_authority_alignment; current 024_document_registry_foundation.
```

No migration was run. This is the remaining startup blocker. The database is not the disposable KYC database, but it is also not safe to advance without an explicit migration approval because it contains existing application data.

## Tests

- Identity resolution and PostgreSQL identity integration tests: **12/12 PASS**.
- JavaScript syntax checks: PASS.
- `git diff --check`: PASS.
- Actual password/OTP login: **NOT EXECUTED**; no password reset or OTP request was authorized.
- Full API startup: **BLOCKED** by migration 025 readiness requirement.

## Exact files changed

- `.env` — local-only storage selector changed to `postgres`.
- `apps/api/src/postgres-identity-repository.js` — normalized read-only email lookup added.
- `apps/api/src/index.js` — API identity lookup delegates to the authoritative repository.
- `apps/api/src/server.js` — authentication lookup awaits the authoritative asynchronous resolver.
- `scripts/auth-recovery-01-readonly.mjs` — redacted read-only diagnostic expanded with ownership metadata.

## Safety

No account, password, OTP configuration, role, membership, company, ledger or subscription record was modified. No production migration, deployment or KYC change was performed.

## Recommended next action

Treat migration `025_accounting_authority_alignment` as a separate controlled database-readiness phase. First audit its dependency chain and run it only against an approved disposable or development clone. Do not bypass the readiness gate or run it against this existing database without explicit authorization.

Production automated KYC remains `NO-GO`.
