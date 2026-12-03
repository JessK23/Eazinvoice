# KYC-4B.R19 — Core Identity, Business and Subscription Fixture

## Result

**PASS offline — concrete core fixture creation implemented; runtime remains pending.**

Added `scripts/lib/kyc-4b-core-fixture-provisioner.mjs`. It uses the setup connection to inspect the actual disposable schema, inserts a synthetic user, two businesses, an active membership and a subscription using only available columns, returns concrete IDs for later KYC/session stages, and deletes only its `kyc4b_<runId>_` rows.

The fixture is explicitly synthetic and run-prefixed. It does not use the original database or production authentication.

## Tests

Core fixture tests: **2/2 PASS**.

## Remaining work

Connect this fixture to the R17 provisioner, R18 migration stage, explicit server/session dependencies and the R9 KYC case fixture. No Docker, PostgreSQL, migrations, application startup or HTTP acceptance was executed.
