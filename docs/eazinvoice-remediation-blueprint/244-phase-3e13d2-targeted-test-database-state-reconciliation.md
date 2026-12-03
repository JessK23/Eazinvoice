# Phase 3E.13D.2 — Targeted Test Database State Reconciliation

## Final verdict

**BLOCKED — TEST FIXTURE STATE NOT RECOVERABLE FROM AVAILABLE EVIDENCE**

The authorized `eazinvoice_test` connection is valid, but the expected accounting fixture is absent. No mapping remediation was attempted.

## Scope and safety

This phase was read-only. It did not copy data, recreate `biz_0014`, rerun Migration 025, insert mappings, alter either database, change configuration, stage, commit, push, or deploy.

## Repository baseline

- Branch: `main`
- `HEAD`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- `origin/main`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Existing modified and untracked worktree content was preserved.

## Configuration and provenance evidence

The repository contains:

- `.env.test.local`, an explicit test-only configuration targeting local `eazinvoice_test`;
- `.env`, the normal local application configuration targeting `eazinvoice`; and
- a prior untracked read-only helper that derived a test target by changing only the database path of the normal URL. That helper is not an approved current connection procedure and was not used for any write.

Report 151 records that `eazinvoice_test` was originally provisioned locally with PostgreSQL 17.11, a dedicated test role, Migration 025 schema initialization, and an explicit `.env.test.local` configuration. Reports 238 and 241 subsequently relied on a test state containing `biz_0014`, completed Migration 025 state, and zero mapping rows.

## Current identity comparison

Read-only metadata checks verified:

| Configuration | Database | Host | Port | Server |
|---|---|---|---:|---|
| `.env.test.local` | `eazinvoice_test` | local IPv6 loopback | 5432 | PostgreSQL 17.11 |
| `.env` | `eazinvoice` | local IPv6 loopback | 5432 | PostgreSQL 17.11 |

The current test target and normal local database are separate databases on the same current local PostgreSQL server. This rules out an active host/port mismatch between the two configurations, but does not establish historical provenance of the prior fixture state.

## Current `eazinvoice_test` state

Read-only queries against the explicit test connection found:

- Expected accounting-authority tables are present.
- `eazinvoice_businesses` contains zero rows for `biz_0014`.
- `eazinvoice_accounting_authority_migrations` contains zero rows in total.
- No `biz_0014` Migration 025 row exists.
- Mapping rows for `biz_0014`: `0`.

This contradicts the retained evidence in Report 238, which recorded `biz_0014` and a completed Migration 025 row in the isolated database.

## Cause assessment

The current evidence supports **fixture-state loss or incomplete reprovisioning**, not a confirmed application or mapping defect. The repository contains no backup, dump, PostgreSQL log, or prior connection artifact that can distinguish conclusively between:

1. the test database being reset or recreated after the earlier verification;
2. the earlier fixture being created on a transient or different database state; or
3. a later test-environment cleanup removing the business and migration rows.

The databases are currently on the same local server, but that alone cannot prove they were the same historical instance at the time of Reports 238 and 241.

## Required next action

Do not execute the two-row mapping correction against the current state. Obtain or approve the original isolated fixture reprovisioning procedure, backup, or controlled test-fixture initialization that creates `biz_0014` and establishes completed Migration 025 state. Verify the resulting database identity and state read-only before any mapping insert is reconsidered.

Do not copy rows from `eazinvoice`, manually fabricate the business, or rerun Migration 025 blindly.

