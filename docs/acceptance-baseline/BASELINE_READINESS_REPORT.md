# EazInvoice Baseline Readiness Report

## Preservation status

PASS for preservation: the repository was inspected read-only; no existing application, migration, test or configuration file was modified; nothing was staged, committed, reset, deleted, renamed or pushed. The four files in this directory are the only intentional changes from this task.

## Findings

- The primary repository remains the approved development source.
- The worktree contains substantial modified and untracked implementation, migration, test, documentation and generated content.
- `.codex/expense-release-candidate` and nested historical worktrees remain excluded from the proposed baseline.
- The selected manifest preserves both 006 files in explicit order and selects the approved provisional 032/033 variants.
- Migration checksums are recorded here, but not enforced by the existing manifest/runner.
- Generic `rlsBypass` call paths remain a security review item.
- Runtime/broker/provisioner/global-state role separation, inter-company payment authorization, legacy-store exclusion and team-seat suspension behavior remain unverified.

## Acceptance blockers

1. No clean release baseline has been frozen.
2. The migration manifest is not checksum-pinned.
3. Security and accounting behavior has not been validated against PostgreSQL 17.
4. Historical reports do not certify this current worktree.

## Exact next implementation task

Implement a read-only/offline baseline verifier that consumes this inventory, validates the selected manifest and SHA-256 values, rejects excluded candidate/generated paths, and fails closed on changed or missing source/migration files. Do not connect to PostgreSQL or alter application behavior in that task.

Development baseline: IN PREPARATION

PostgreSQL acceptance: NOT AUTHORIZED

Production: NO-GO
