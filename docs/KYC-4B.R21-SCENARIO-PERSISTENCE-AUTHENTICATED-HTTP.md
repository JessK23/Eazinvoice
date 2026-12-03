# KYC-4B.R21 — Scenario Persistence and Authenticated HTTP Execution

## Result

**PASS offline — concrete persistence and HTTP transport calls implemented; runtime remains pending.**

Added `scripts/lib/kyc-4b-scenario-runtime.mjs`:

- persists all eight verification cases;
- persists consent for each case;
- persists applicable evidence states, including expired/invalidated evidence;
- persists human/service decisions where applicable; and
- invokes the authenticated HTTP request function once for each canonical scenario.

## Tests

Scenario persistence and HTTP execution tests: **3/3 PASS**.

## Remaining work

Connect these functions to the R20 application stage and add PostgreSQL outcome assertions. No Docker, PostgreSQL, migrations, application startup, providers or live HTTP requests were executed.
