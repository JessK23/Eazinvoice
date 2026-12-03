# KYC-4B.R20 — KYC Fixture Binding and Application Startup

## Result

**PASS offline — R19 core IDs are bound to all eight KYC scenarios and the application startup stage requires isolated dependencies.**

Added `scripts/lib/kyc-4b-application-stage.mjs`.

It binds the R19 user/business IDs to eight concrete states: legacy status, pending, expired evidence, invalidated evidence, withdrawn consent, human decision, wrong-company access and automated-provider verified. It then starts the application only with an owned run target, explicit `postgresPool`, explicit `sessionAdapter` and `acceptanceMode: "kyc-4b"`.

## Tests

Application-stage and scenario-binding tests: **3/3 PASS**.

## Remaining work

The scenario state objects still need to be persisted through the R9 KYC fixture provisioner and then exercised by the real authenticated HTTP runner. No application server, Docker, PostgreSQL or provider was accessed.
