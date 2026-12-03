# KYC-4A.1 — Complete Authenticated PostgreSQL HTTP Fixture Orchestration

## Result

**PASS — offline fixture orchestration is ready; live runtime remains separately authorized.**

Added `scripts/lib/kyc-http-gate-fixtures.mjs` with explicit synthetic plans for all eight canonical HTTP cases. The orchestrator requires an injected fixture creator and authenticated request function, builds one request definition per case, checks the expected HTTP outcome, and preserves cleanup supplied by the fixture environment.

## Case expectations

The seven denial scenarios expect HTTP 403: legacy status, pending state, expired evidence, invalidated evidence, withdrawn consent, human decision and wrong-company access. The only allow case is a verified state with `AUTOMATED_SERVICE` provenance, `online_provider` source, valid evidence and active consent; it expects HTTP 200.

## Safety boundary

This phase does not create databases, roles or containers, connect to PostgreSQL, start an application server, call providers or modify application configuration. Fixture creation and HTTP transport are dependency-injected so KYC-4B can bind them to a separately authorized isolated runtime.

## Offline tests

`tests/kyc-http-gate-fixtures.test.js`: **3/3 PASS**. Combined with the KYC-4A suite, the fixture and runner checks remain offline only; no case is promoted to live acceptance.

## Recommended next action

Proceed to separately authorized KYC-4B. Its setup must supply real synthetic PostgreSQL fixtures, an isolated application server and authenticated HTTP requests, then invoke the existing runner with deterministic cleanup.
