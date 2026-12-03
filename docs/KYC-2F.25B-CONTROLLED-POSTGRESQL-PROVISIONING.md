# KYC-2F.25B — Controlled PostgreSQL Provisioning

## Separate results

- **KYC-2F.25B environment provisioning:** `PASS`
- **KYC-2F.25 authorization/isolation/persistence acceptance:** `PARTIAL`

## Provisioned resources

- Database: `eazinvoice_kyc_test`
- Runtime role: `eazinvoice_kyc_runtime`
- Host: local PostgreSQL only
- Credential: generated and stored only in a protected local recovery directory; not printed or committed
- Resources retained for subsequent authorized KYC testing

The original `eazinvoice` database and production Render database were not used for writes.

## Privilege and isolation checks

The runtime role was verified as:

- SUPERUSER: false
- CREATEDB: false
- CREATEROLE: false
- BYPASSRLS: false
- KYC tables present: 6

The runtime role could not read the original database's `eazinvoice_users` table. The original database read-only baseline remained unchanged: 38 users, 38 businesses, 1 membership, 0 ledger accounts, 0 journals, 2 subscriptions, migrations 024 and 025.

## Schema preparation

Applied to the disposable database only:

`001 → 003 → 004 → 005 → 006 audit → 006 compliance → 011 → 012`

Then applied the unregistered KYC-2C fixture with FORCE RLS and synthetic-only tables.

## Acceptance smoke tests

Six synthetic runtime checks passed:

- non-privileged runtime role;
- authorized company read;
- cross-company read isolation;
- missing-context fail-closed behavior;
- cross-company insert denial;
- inability to read the original application's user table.

The existing full KYC acceptance scripts remain Docker-hardcoded and were not executable against this local database without a separate harness adaptation. Therefore full KYC-2F.25 acceptance is not promoted to PASS.

## Files added

- `scripts/kyc-2f25b-provision-local-postgres.mjs`
- `scripts/kyc-2f25b-local-acceptance.mjs`

No production code, migrations, accounts, permissions, financial records or subscriptions were changed. Production automated KYC remains `NO-GO`.
