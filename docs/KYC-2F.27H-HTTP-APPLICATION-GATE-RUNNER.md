# EazInvoice — KYC-2F.27H HTTP Application-Gate Acceptance Runner

## Result

**KYC-2F.27H PASS — offline runner infrastructure ready; live runtime acceptance pending.**

Production automated KYC remains **NO-GO**.

## Runner capabilities

Added `scripts/lib/kyc-http-gate-acceptance.mjs`, which:

- requires an explicitly supplied isolated PostgreSQL target;
- rejects protected databases, production-like targets, `DATABASE_URL` fallback and Docker provisioning mode;
- redacts passwords from the runner target report;
- enforces the canonical eight application-gate cases;
- dispatches actual HTTP request definitions supplied by the live runner;
- reports per-case PASS/FAIL results and totals.

Canonical cases:

- legacy status denied;
- pending state denied;
- expired evidence denied;
- invalidated evidence denied;
- withdrawn consent denied;
- human decision denied;
- wrong-company denied;
- automated-provider verified allowed.

## Offline verification

- `tests/isolated-postgres-target.test.js` — 4/4 PASS.
- `tests/kyc-http-gate-acceptance.test.js` — 2/2 PASS.
- Combined result: **6/6 PASS**.
- Syntax and `git diff --check`: PASS.

No PostgreSQL cluster, database, role, migration, application configuration, provider, or production resource was created or modified.

## Next phase

KYC-2F.27I may now use this runner with the separately authorized disposable PostgreSQL 17 environment. The live runner still needs to bind the request definitions to the real authenticated EazInvoice HTTP endpoints and execute the eight cases.
