# KYC-4B Node Runtime Composition

Status: PASS offline.

Entrypoint: `scripts/kyc-4b-runtime-entrypoint.mjs`

The entrypoint imports and composes the existing provisioner, migration runner, core fixture provisioner, scenario persistence/HTTP executor, PostgreSQL outcome assertions and runtime coordinator. It requires explicit database, session, server, process-execution and cleanup dependencies; it does not use ambient database configuration.

Tests: `tests/kyc-4b-runtime-entrypoint.test.js` — 2/2 PASS.

No Docker, PostgreSQL, migrations, application server, live providers or production resources were accessed. The PowerShell launcher remains separate and is not activated by this change.
