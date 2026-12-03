# EazInvoice Source Baseline Inventory

Generated read-only on 2026-11-15.

## Repository identity

- Root: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `eazinvoice/database-integration`
- HEAD: `276183ef1335572d0b1ed87157dbbf3b1e69509f`
- HEAD subject: `feat(db): integrate explicit PostgreSQL migration manifest and ledger mappings`

The worktree was already substantially modified and untracked before this inventory. No existing source, migration, test or configuration file was modified by this task.

## Proposed source inclusion

The authoritative development source is the primary tree. The acceptance-relevant primary API set is:

`apps/api/src/index.js`, `server.js`, `client.js`, `session-store.js`, `store.js`, `company-data-plane.js`, `postgres.js`, `postgres-state.js`, `postgres-accounting.js`, `postgres-persistence-adapter.js`, `postgres-accounting-integrity.js`, `postgres-accounting-foundation.js`, `postgres-accounting-event-repository.js`, `postgres-payment-allocation-repository.js`, `postgres-company-provisioner.js`, `postgres-identity-repository.js`, `postgres-entitlements.js`, `postgres-subscription-repository.js`, `postgres-business-settings-repository.js`, `postgres-reporting.js`, `postgres-financial-sync.js`, `postgres-core-sync.js`, `postgres-provider-event-repository.js`, `postgres-test-transaction.js`, `postgres-write-budget.js`, `postgres-write-footprint.js`, `ledger-authority.js`, `accounting-event-reconciliation.js`, `accounting-service.js`, `accounting-period-service.js`, `financial-reporting-service.js`, `bank-reconciliation-service.js`, `legacy-financial-store-guard.js`, `global-state-service.js`, `global-security-audit.js`, `session-acceptance-guards.js`, `e2e-bootstrap-guards.js`.

KYC/security adapters required by the current application contract are the `kyc-*`, provider-adapter, `profile-requirements.js`, and `razorpay-event-transition-policy.js` files in the same directory. They require dependency review before freeze.

Acceptance runner files are the `scripts/stage-1e-*`, `scripts/postgres-*`, `scripts/lib/isolated-postgres-target.mjs`, `scripts/lib/kyc-4b-*`, and the two `scripts/e2e-postgres-*` files. They are implementation candidates, not runtime evidence.

## Modified tracked files

The tracked modifications include API/database files (`apps/api/src/client.js`, `financial-reporting-service.js`, `index.js`, `postgres-accounting.js`, `postgres-persistence-adapter.js`, `postgres-state.js`, `postgres.js`, `profile-requirements.js`, `server.js`, `session-store.js`, `store.js`), web files, `package.json`, Android build configuration, the migration manifest, and two tests (`tests/expense-accounting.test.js`, `tests/progressive-profile-kyc.test.js`).

## Untracked implementation files

Untracked primary implementation includes the company data plane, accounting integrity/reconciliation, PostgreSQL repositories/provisioner, global-state and security services, KYC/provider adapters, acceptance scripts, fixtures, migrations `035`–`044`, and related tests. These are preserved but require review before being declared part of a release baseline.

## Exclusions

Exclude from the proposed baseline, without deleting them: `.codex/expense-release-candidate`, nested historical worktrees (`f471`, `f90f`, `phase1-identity-review`), Gradle caches, temporary files, runtime artifacts, screenshots, plugin archives, local secret files and credential/session-bearing artifacts. The local `.e2e-local-secret.tmp` was identified by name only; its contents were not read or hashed.

## Unresolved authority questions

The source revision is not clean; the candidate tree contains competing security implementations; and the primary source still contains `rlsBypass` call paths. These must be resolved before local PostgreSQL acceptance.
