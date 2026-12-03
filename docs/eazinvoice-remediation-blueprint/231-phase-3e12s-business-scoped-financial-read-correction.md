# Phase 3E.12S — Business-Scoped Financial Read Correction

Phase: 3E.12S
Package: ACCT-EXPENSE-01
Baseline: main; expected HEAD and origin/main fc5b196942249c61cb953f96f94195718a44b4f3
Mode: Surgical source correction; no database migration

Final verdict: BUSINESS-SCOPED FINANCIAL READ CORRECTION IMPLEMENTED — READY FOR INDEPENDENT ACCEPTANCE

## Confirmed defects

Authorized team members could be denied bank, period, opening-balance, financial-year, and year-end records because the store helpers filtered by the record ownerUserId. The API had already validated the requested business workspace, but then passed the workspace owner into owner-based helpers.

This was a visibility defect. It did not justify weakening tenant isolation or changing historical journal ownership.

## Exact source functions

Corrected:

- apps/api/src/store.js
  - listAccountingPeriodsForUser
  - listOpeningBalanceSetsForUser
  - listFinancialYearsForUser
  - listYearEndClosesForUser
  - listBankAccountsForUser
  - getBankAccount
  - listBankStatementLinesForUser through its bank-account visibility dependency
- apps/api/src/index.js
  - listBankAccounts
  - getBankAccount
  - listBankStatementLines
  - bank statement match/unmatch visibility lookups
  - listAccountingPeriods
  - listOpeningBalanceSets and detail lookup
  - listFinancialYears
  - listYearEndCloses and reopen visibility
- tests/accounting-ownership-visibility.test.js

New helper behavior:

The store now checks the requested business through the existing getBusinessWorkspaceAccess contract and requires read permission. It filters financial records by the authorized businessId rather than by the acting user’s or owner’s user ID.

The shared resolver in apps/api/src/ledger-authority.js was not changed.

## Authorization contract

The existing membership contract remains authoritative:

- owners and admins retain read access;
- active, accepted, non-expired team members are resolved against the selected business;
- accountants retain read and writeRecords permissions;
- viewers retain read-only access;
- removed or invalid members fail closed;
- the API still resolves the workspace and role before the store read.

No owner impersonation was introduced. The acting user is now passed into the financial-read helpers.

## Business read-scope contract

Every corrected read:

1. uses the validated businessId;
2. checks the acting user’s access to that business;
3. returns only records belonging to that business;
4. preserves legacy ownerUserId and ledger/account IDs as historical fields;
5. does not use account codes or owner identity as a cross-business fallback.

The existing Business-plan feature gate remains in force at the API workspace boundary. This correction does not bypass subscription or role requirements.

## Team-member visibility

Focused tests confirm that an authorized accountant can read the shared business’s bank account, accounting period, and opening-balance collection through the business-scoped store contract. Unauthorized users and revoked members fail closed.

The API’s existing plan gating remains a separate operational prerequisite for an end-to-end team-accountant HTTP workflow.

## Legacy data handling

Legacy bank/cash records remain visible when safely attributable to the selected business. Their ledgerAccountId and businessId values are unchanged.

No canonical account mapping was created. No parallel PostgreSQL identity was deleted or merged. Missing Migration 025 mappings remain an explicit separate remediation gap.

## Cross-business isolation

Focused tests cover two businesses owned by one user with separate bank records. Each selected business returns only its own bank record. A different user and a revoked member cannot read the business.

The shared ledger resolver and its cross-business rejection behavior were preserved.

## Financial integrity

No journal, Expense, reversal, opening balance, financial year, period, ledger account, bank account, or Migration 025 row was changed.

Selected accounting and Banking regressions passed, including bank reconciliation, accounting periods, opening balances, year-end close/reopen, tenant isolation, and provider-settlement banking.

## Test results

Ownership and relevant accounting command:

- 22 passed, 0 failed.

This included:

- 4 new business-scoped ownership tests;
- 6 accounting authority/scope tests;
- 12 Expense accounting tests.

Selected financial regression command:

- 18 passed, 0 failed.

Included Banking P1-7, accounting period/opening-balance P1-9, year-end P1-10, and provider-settlement-banking tests.

Syntax checks:

- apps/api/src/index.js: passed;
- apps/api/src/store.js: passed;
- tests/accounting-ownership-visibility.test.js: passed.

git diff --check: passed with existing line-ending warnings only.

## Exact modified files

- apps/api/src/index.js
- apps/api/src/store.js
- tests/accounting-ownership-visibility.test.js
- docs/eazinvoice-remediation-blueprint/231-phase-3e12s-business-scoped-financial-read-correction.md

Excluded and unchanged:

- apps/api/src/ledger-authority.js;
- Migration 025 and all database migrations;
- historical journals and financial totals;
- Android and unrelated worktree files.

## Remaining mapping gap

Migration 025 mappings for biz_0014 remain missing. This correction intentionally does not execute or alter that data remediation. The mapping inventory and idempotent manual-review rules from Report 230 remain the next separate data-approval boundary.

## Independent acceptance gate

Phase 3E.12T must independently verify:

- owner, accountant, viewer, revoked-member, and unauthorized access;
- two-business isolation and same-code separation;
- legacy and canonical financial-record visibility;
- no duplicate rows and unchanged totals;
- bank statement and reconciliation visibility;
- PostgreSQL persistence/reload of the read boundary;
- no effect on Migration 025 or the accepted ledger resolver.

Expense browser posting remains blocked until this acceptance and the separate mapping decision are complete.

Source changes: three implementation/test files plus this untracked report.
Database writes: none outside in-memory isolated unit-test fixtures.
Migration 025: unchanged.
Shared ledger resolver: preserved.
Financial-year lifecycle: unchanged.
Staging: unchanged.
Commit/push/deployment: not performed.
