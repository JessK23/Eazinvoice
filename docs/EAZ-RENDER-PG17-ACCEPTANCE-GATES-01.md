# EazInvoice — Render PostgreSQL 17 Acceptance and Release Gates

## Gate 1 — Source contract

Required: approved environment/role/TLS/migration contracts, no contradictions,
approved migration manifest. Evidence: reviewed documents and hashes. Failure:
NO-GO.

## Gate 2 — Implementation review

Required: source changes reviewed for endpoint identity, pool isolation,
fail-closed startup and secret redaction. Evidence: diff and focused tests.

## Gate 3 — Offline acceptance

Run `npm test`, `npm run lint`, configuration/authorization/pool tests and
static secret checks. Do not treat fake pools as proof of PostgreSQL RLS.
Expected: all applicable tests pass; environment failures recorded separately.

## Gate 4 — Disposable PostgreSQL 17

Apply only the approved manifest to an isolated target. Verify role attributes,
memberships, ownership, PUBLIC ACLs, SECURITY DEFINER ownership, migration
ledger, FORCE RLS, tenant A/B denial, capability expiry, transaction cleanup,
financial integrity and no production endpoint. Destructive tests are allowed
only on the approved disposable target.

## Gate 5 — Render staging

Use a separate Render PG17 staging database. Verify managed-role capabilities,
TLS certificate/hostname validation, exact endpoint/database/role identity,
migration authority, restricted startup, health/readiness, API and browser
flows, rollback and secret/log hygiene. No production data or roles.

## Gate 6 — Production release

Requires explicit approval of source revision, migration manifest/checksums,
role inventory, TLS configuration, staging evidence, rollback plan and release
window. No automatic migration from normal startup.

## Gate 7 — Post-deployment verification

Read-only checks verify deployed revision, PG17 identity, approved schema
ledger, restricted roles, TLS, readiness separation, no unauthorized migration,
no secrets in logs and tenant-isolation health evidence. Any mismatch blocks
traffic or triggers approved incident response.

## Test matrix

| Area | Objective | Live DB | Production-safe |
|---|---|---:|---:|
| Config | Missing/wrong URL, role, endpoint, TLS | No | Yes |
| Manifest | Checksum/order/candidate rejection | No | Yes |
| Roles | Attributes, memberships, ownership, grants | Yes | Staging only |
| RLS | Company A/B denial and FORCE RLS | Yes | Disposable/staging |
| Capability | Missing, forged, expired, reused | Yes | Disposable/staging |
| Transactions | Pool reuse and rollback cleanup | Yes | Disposable/staging |
| Financial integrity | Invoice/payment/allocation invariants | Yes | Disposable/staging |
| API/browser | Auth, company selection, workflows | Maybe | Staging |
| Deployment | Health, rollback, revision | No/managed | Staging/production-safe |

## Evidence requirements

Each gate records revision, target identity, role identity, script/migration
hashes, timestamps, command, exit code, sanitized output and reviewer. Never
record passwords, complete connection URLs, tenant records or secrets.

## GO/NO-GO

Any missing gate evidence, live-target ambiguity, role/privilege mismatch, TLS
failure, RLS failure, migration drift or secret exposure is NO-GO. Passing
offline tests alone never authorizes Render production.
