# EazInvoice Baseline V2 Reconciliation

Generated read-only on 2026-11-15.

## Why Task 2 was blocked

The original Task 1 JSON contained 21 entries, no source hashes, no machine-readable ordered migration list, and ambiguous `review-then-include` statuses. A fail-closed verifier could not safely reconstruct those expectations.

## V2 proposal

This proposal records explicit inclusion decisions and SHA-256 hashes for the acceptance-relevant primary API, web, runner, test, configuration and migration scope. It preserves the approved manifest order, including both 006 files and the selected 032/033 variants. The proposal is generated from a dirty working tree and is not approved or frozen.

Included-file counts: {"api-source":57,"web-source":14,"other":1,"migration":45,"configuration":1,"acceptance-script":72,"acceptance-test":106}

Selected migrations: 45. Duplicate prefix handling: both 006 files are distinct entries in manifest order.

Migration manifest SHA-256: `EDCDBAD76C62D466602E107B24200A976F18D0A90D2B60DA74DFD48D9D7A0367`.

## Exclusions

The proposal excludes candidate trees, nested historical worktrees, generated build/runtime artifacts, screenshots, archives, temporary files and sensitive-name paths. Exclusion does not delete anything.

## Unresolved review

The proposal does not resolve generic RLS bypass policy, role/grant compatibility, primary-versus-candidate implementation differences, legacy financial-store coverage, or historical-test applicability. These remain review items and do not become silently approved.

## Review required before approval

Review the exact file scope, especially untracked implementation and acceptance files; validate migration dependencies; confirm the 032/033 choices; and approve the proposed snapshot before implementing Task 2.

Development baseline: PROPOSED — NOT FROZEN
Offline integrity verifier: BLOCKED UNTIL INVENTORY APPROVAL
PostgreSQL 17 acceptance: NOT AUTHORIZED
Production: NO-GO

