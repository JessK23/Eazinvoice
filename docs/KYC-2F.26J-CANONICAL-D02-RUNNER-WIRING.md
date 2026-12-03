# KYC-2F.26J — Canonical D02 Runner Wiring

## Result

**KYC-2F.26J PARTIAL — fail-closed mode wiring and offline validation complete; live external-target executor remains pending.**

No database, Docker container, role, migration or application configuration was accessed or modified.

## Changes

`scripts/kyc-postgres-security-acceptance.mjs` now requires an explicit mode:

- `--database-mode=external-isolated`: validates the explicit isolated target and refuses execution until the SQL executor is wired.
- `--database-mode=docker`: preserves the existing Docker assertion body for separately authorized legacy use.
- omitted mode: fails closed instead of silently provisioning Docker.

The external mode uses `readIsolatedPostgresTarget()` and redacted target metadata only. It never falls back to `DATABASE_URL`, `kyc2c`, or an application database.

## Offline results

- Canonical runner wiring tests: **3/3 PASS**
- Existing isolated-target adapter tests: **4/4 PASS**
- Syntax checks: PASS
- `git diff --check`: PASS; existing line-ending warnings only
- Canonical assertion source preservation: PASS

## Important limitation

The current canonical assertion implementation is coupled to synchronous Docker `exec` operations. The external mode validates configuration but intentionally refuses to run until those operations are replaced with an explicit PostgreSQL executor. This prevents a false PASS and prevents accidental Docker or protected-database access.

Therefore the canonical D02 suite was not executed in this phase, and D02 remains unpromoted.

## Next live-execution requirements

The next phase needs a newly authorized isolated PostgreSQL 17 environment and a narrowly scoped async PostgreSQL executor that:

- uses the validated target only;
- supplies setup, runtime and broker connections separately;
- creates only synthetic fixtures;
- never runs migrations or drops the database;
- preserves all canonical result IDs and accounting.

Production automated KYC remains **NO-GO**.
