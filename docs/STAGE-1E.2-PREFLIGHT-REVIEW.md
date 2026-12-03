# Stage 1E.2 — Final Read-Only Preflight Review

## Classification

**BLOCKED — do not authorize runtime execution yet.**

The focused offline suite passes, but source inspection found concrete gaps that prevent a safe claim of executable Stage 1E acceptance.

## Verification performed

- Focused Stage 1E/accounting suite: **28/28 PASS**.
- JavaScript syntax checks for the Stage 1E runner, bindings and handlers: **PASS**.
- `git diff --check`: **PASS** (only existing line-ending warnings).
- Docker/PostgreSQL/runtime execution: **not performed**.

## Findings

1. **Concurrency is not independently sessioned.** `runStage1eConcurrencyRollback()` receives one request function for both concurrent operations; it does not create or prove independent database sessions.
2. **Rollback is not tested.** The handler returns `rollbackVerified: true` after the reversal-count check. It does not execute failure-injection transactions or verify that partial records are absent.
3. **SQL assertions are incomplete.** They check limited journal counts and balance equality. The Company B check is not a genuine cross-company RLS session test because it can pass simply because no Company B rows exist. Role denial, FORCE RLS, committed state, periods, opening balances, reversal linkage and report reconciliation are not independently asserted.
4. **Role validation is declarative.** The `roles` stage returns role names but does not verify grants, database role attributes, `BYPASSRLS`, FORCE RLS or tenant denial of protected global tables.
5. **Fixture binding is incomplete.** The binding expects `businessId`, `otherBusinessId` and `fixtureUserId` on the provision target, while the provisioner does not establish those accounting fixtures. It also creates accounting prerequisites only for Company A.
6. **Runner evidence validation is insufficient.** It validates that handlers exist, but does not require concrete stage evidence such as eight HTTP outcomes, independent SQL assertions, role/RLS evidence or rollback evidence.
7. **Cleanup contract is inconsistent.** The Stage 1E runner requires `cleanup.verified === true`, while the reused KYC cleanup result exposes removed resources without that explicit verification flag. This must be reconciled before execution.
8. **No safe Stage 1E command exists yet.** The code exposes a programmatic `createStage1eExecution()` factory, but no reviewed CLI/PowerShell entrypoint that supplies all concrete dependencies and performs the Stage 1E lifecycle. The KYC launcher must not be reused as an accounting command by assumption.
9. **Legacy-store exclusion is not proven end-to-end.** The inspected Stage 1E workflow does not instrument or assert that the accounting request, persistence, retrieval and reporting path never reaches the legacy financial store.

## Security scope

The intended acceptance remains the shared PostgreSQL/company-scoped RLS architecture. It would not prove physical database-per-company isolation. No provider calls or production resources were used during this review.

## Runtime command status

There is currently **no safe executable Stage 1E command** to provide. Any command would be incomplete because the concrete dependency injection, independent sessions, role assertions and cleanup contract are not yet closed.

## Required closure before authorization

- Bind real fixture, server, HTTP, SQL assertion and cleanup dependencies.
- Create independent sessions for concurrency and RLS tests.
- Implement real rollback scenarios and absence checks.
- Verify roles, grants, `BYPASSRLS`, FORCE RLS and protected-table denial.
- Make the target/fixture identity explicit and complete for both companies.
- Enforce evidence-bearing stage outputs and exact acceptance counts.
- Reconcile cleanup verification and add legacy-store access assertions.
- Add and review one explicit Stage 1E launcher/entrypoint.

**Production activation remains NO-GO; KYC-4B Attempt 11 remains blocked.**
