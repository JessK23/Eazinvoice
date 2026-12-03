# EazInvoice — KYC-2F.27G Application-Gate Runtime Acceptance

## Result

**KYC-2F.27G BLOCKED — application-gate runtime runner unavailable.**

## Preflight

- Docker Desktop Linux engine: reachable, Docker `29.9.2`, Linux server.
- Existing lower-level KYC PostgreSQL harness: present.
- Dedicated KYC-2F.27G application-gate runner: **not present in the repository**.

The available KYC scripts exercise persistence, RLS, concurrency and decision-state behavior directly. They do not execute the actual EazInvoice HTTP subscription/payment activation paths with the automatically initialized authoritative KYC repository. Running those scripts would not establish KYC-2F.27G acceptance.

## Execution status

No disposable cluster, database, role, migration, application configuration, provider, production database, or existing local database was created or modified during this phase.

## Required next step

Create a dedicated application-gate acceptance runner that:

1. provisions only the authorized disposable PostgreSQL 17 environment;
2. starts the application against that environment without changing repository configuration;
3. injects or initializes the authoritative KYC repository;
4. executes subscription activation, renewal, downgrade and payment-activation requests;
5. proves denial for legacy/manual/pending/expired/invalidated/withdrawn-consent and wrong-company states;
6. proves success only for a valid automated-provider snapshot;
7. verifies restricted roles and cleanup.

That runner must be reviewed and executed in a subsequent controlled phase. The existing D02 acceptance remains valid, but it does not substitute for 27G application-gate acceptance.
