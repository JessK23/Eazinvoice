# KYC-2F.26I — Canonical D02 Runner Isolation Adapter

## Result

**KYC-2F.26I PASS — offline isolation adapter implemented and validated.**

No database, Docker container, PostgreSQL role, migration or application configuration was accessed or modified.

## Original limitation

`scripts/kyc-postgres-security-acceptance.mjs` provisions Docker internally, hardcodes `kyc2c`, generates credentials in-process, and does not accept an already provisioned isolated PostgreSQL target. The existing local harness mode targets the retained local test database and is not suitable for the cleaned KYC-2F.26G cluster.

## Adapter

Added `scripts/lib/isolated-postgres-target.mjs` with explicit test-only configuration:

- `KYC_ISOLATED_TARGET=true`
- isolated host, port and database
- runtime and broker credentials
- expected cluster identity

The adapter fails closed for incomplete configuration, protected database names, non-local/production-like targets, cluster identity mismatch, `DATABASE_URL` fallback and Docker mode. Redaction excludes passwords and capability secrets.

Canonical D02 assertion IDs are preserved in the adapter registry; no acceptance meaning was changed.

## Offline results

- Isolated target validation: PASS
- Missing/partial configuration rejection: PASS
- Protected/production-like target rejection: PASS
- Cluster identity mismatch rejection: PASS
- Application database fallback rejection: PASS
- Docker-mode rejection: PASS
- Credential redaction: PASS
- Canonical assertion registry preservation: PASS
- `tests/isolated-postgres-target.test.js`: **4/4 PASS**

The adapter does not create databases, roles, Docker resources or migrations.

## Compatibility limitation

The existing canonical runner still needs a follow-up wiring change to replace its Docker-specific execution path with this explicit target for live PostgreSQL execution. That wiring cannot be validated without a newly authorized isolated environment, because the KYC-2F.26G environment was cleaned up.

## Next execution requirements

Authorize one fresh isolated PostgreSQL 17 environment, then wire the runner’s SQL execution and fixture cleanup to the adapter and run the canonical D02 suite. Do not redirect the runner to any protected database.

D02 remains **not promoted**. Production automated KYC remains **NO-GO**.
