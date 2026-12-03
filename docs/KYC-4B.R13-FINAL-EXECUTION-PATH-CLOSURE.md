# KYC-4B.R13 — Final Acceptance-Mode Isolation and Launcher Closure

## Result

**PARTIAL — acceptance-mode fallback is now prohibited; the launcher is not yet technically executable.**

## Isolation correction

`createServerAsync({ acceptanceMode: "kyc-4b" })` now requires:

- an explicit `postgresPool`;
- an explicit `sessionAdapter`; and
- no ambient `EAZINVOICE_SESSION_DATABASE_URL`.

Normal startup outside KYC-4B acceptance mode retains its existing fallback behavior. The concrete runtime binding passes `acceptanceMode: "kyc-4b"` and both explicit dependencies.

## Launcher audit

The PowerShell launcher remains plan-only. Its stage manifest is complete, but the repository still lacks a single executable implementation that provisions the disposable PostgreSQL cluster/roles, applies migrations, creates all core identity/business/subscription records, starts the server with both injected dependencies, invokes the guarded session endpoint, asserts PostgreSQL state and performs owned cleanup.

The launcher therefore remains disabled and must not be treated as runtime-ready.

## Tests

Acceptance isolation and launcher guard tests: **3/3 PASS**. Existing R7–R12 tests remain required; no Docker/PostgreSQL access occurred.

## Remaining blocker

Implement and review the concrete runtime provisioner/launcher chain. Do not enable `-Execute` until every stage is executable and covered by offline failure-injection tests.
