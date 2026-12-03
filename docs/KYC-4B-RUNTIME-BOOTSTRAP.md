# KYC-4B Runtime Bootstrap

Status: PASS offline; runtime not executed.

Entrypoint bootstrap: `scripts/kyc-4b-runtime-bootstrap.mjs`.

The bootstrap uses the existing `pg` package, `createPostgresSessionAdapter`, `createServerAsync` and guarded E2E session provisioner. PostgreSQL query pools, runtime pools and session adapters are derived from the provisioned target's host, dynamic port, database and role credentials. No ambient database URL is used.

Bootstrap tests: 1/1 PASS. No Docker, PostgreSQL, migrations, application server, providers or protected resources were accessed.
