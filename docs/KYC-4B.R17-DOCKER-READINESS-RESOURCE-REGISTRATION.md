# KYC-4B.R17 — Docker Creation, Readiness and Resource Registration

## Result

**PASS offline — provisioner invocation is connected; runtime remains unexecuted.**

The concrete provisioner now invokes the injected executor in this order:

1. Docker server version check;
2. container collision inspection;
3. PostgreSQL 17 container creation with run-specific ownership labels;
4. immediate resource registration;
5. repeated `pg_isready` polling;
6. restricted runtime/broker role creation; and
7. published-port inspection.

If readiness fails after creation, the resource has already been registered for coordinator cleanup. Existing resources are never adopted.

## Tests

Provisioner and coordinator tests: **9/9 PASS**.

## Remaining work

Migrations, core identity/business/subscription fixtures, server startup, authenticated sessions, HTTP cases and PostgreSQL assertions remain separate stages. No Docker or PostgreSQL command was executed.
