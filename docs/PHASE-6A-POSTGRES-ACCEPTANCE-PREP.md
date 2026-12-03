# EazInvoice Phase 6A PostgreSQL Acceptance Preparation

Status: PREPARED OFFLINE — EXECUTION NOT AUTHORIZED

## Authoritative prerequisites

The existing migration chain provides invoice/payment tables in migration 003, canonical company columns in 012, financial events in 013, transactional idempotency indexes in 023, capability/runtime and broker roles in 032, allocation RLS and uniqueness in 038–041, and reversal/refund tables in 017. Candidate migrations 046–049 remain outside the authoritative manifest and require separate approval.

## Roles and boundaries

- `eazinvoice_tenant_runtime`: restricted tenant data-plane role; must not issue capabilities or read signing secrets.
- `eazinvoice_tenant_broker`: capability issuer; must not be used as the ordinary tenant runtime role.
- `eazinvoice_provisioner` / `eazinvoice_bootstrap_owner`: provisioning-only roles; not application accounting identities.
- PostgreSQL superuser or host service: prohibited for acceptance operations.

## Offline acceptance cases

The machine-readable registry is `scripts/phase-6a-acceptance-contract.mjs`. It covers tenant isolation, membership denial, least privilege, FORCE RLS, capability binding/expiry, pool reuse, invoice/payment/allocation/refund concurrency, idempotency, rollback and balance/journal consistency. Every case begins as `NOT RUN`; no offline result is treated as PostgreSQL evidence.

## Required disposable target

Before execution, obtain explicit approval for a new run-owned PostgreSQL 17 target with:

- host `127.0.0.1`;
- a newly verified port distinct from 5432 and 55441;
- a new database and data directory;
- explicit runtime and broker credentials;
- no ambient `DATABASE_URL` or production credentials;
- recorded image/binary identity and ownership manifest.

The acceptance contract rejects missing target fields, protected ports, the default `postgres` database and ambient connection strings.

## Current compatibility findings

The source repositories use the expected table names and company columns. Runtime behavior still requires PostgreSQL verification for RLS, grants, capability functions, transaction-local context cleanup, concurrent allocation/refund limits and rollback. Journal posting depends on the authoritative account rows and company owner identity being present in the target.

## Not authorized

No migrations, SQL, database server, protected PostgreSQL environment, Render service or live application server may be accessed under this preparation step.
