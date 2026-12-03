# Phase 3E.12R — Accounting Ownership Remediation Blueprint

Phase: 3E.12R
Package: ACCT-EXPENSE-01
Mode: Read-only remediation planning
Baseline: main; expected HEAD and origin/main fc5b196942249c61cb953f96f94195718a44b4f3
Database inspected: eazinvoice_test only
Final verdict: OWNERSHIP REMEDIATION PLAN CONFIRMED — CONTROLLED IMPLEMENTATION READY

No source changes, test changes, database writes, migration execution, staging, commit, push, deployment, production access, or Render changes were performed.

## Migration 025 contract

Migration 025 creates:

- one migration row per business and migration version;
- a fingerprint and status;
- immutable historical-account mapping identity fields;
- a uniqueness constraint on business_id, legacy_account_id, and canonical_role;
- tenant RLS policies on both migration tables.

The existing implementation uses a transaction advisory lock, replays a completed matching fingerprint, preserves manual_review as a stop state, and refuses to continue a previously manual-review migration automatically.

The contract therefore supports safe, idempotent remediation. It does not authorize deleting legacy rows, rewriting posted journal lines, or treating a completed migration row as proof that all expected mappings exist.

## biz_0014 mapping gap

Read-only inspection of eazinvoice_test found:

- migration AUTH-ACCOUNTING-MIGRATE-01A for biz_0014: completed;
- current chart fingerprint: matches the canonical chart;
- accounting_authority_mappings for biz_0014: zero rows;
- parallel active legacy and canonical PostgreSQL identities for most system codes;
- bank bacc_0011 linked to legacy acct_0151 / 1120;
- cash bacc_0012 linked to legacy acct_0152 / 1131;
- posted opening balance obs_0001 linked to ob_0012.

This is a mapping-completeness gap, not permission to infer that every duplicate row is interchangeable. A mapping row must name the preserved legacy account, one canonical role, an explicit mapping status, and a reason code. Any duplicate role, conflicting lifecycle evidence, or uncertain bank/reconciliation lineage must remain manual_review.

## Historical integrity

Posted journals and journal lines must retain their existing account IDs. The correction must not:

- delete or merge legacy ledger rows;
- update account_id on posted journal lines;
- rewrite opening-balance or settlement history;
- change historical totals;
- make an account inactive merely to hide ambiguity;
- treat a mapping table as permission to post without current fingerprint and scope validation.

The safe model is canonical authority for new runtime selection plus immutable compatibility mappings for historical identities.

## Mapping remediation design

The data remediation should be a separate, explicitly approved operation using the existing Migration 025 transaction and advisory-lock boundary:

1. Inventory each affected business and all active legacy/canonical candidates by code and role.
2. Verify owner, business/company scope, account type, normal balance, role, lifecycle, bank linkage, reconciliation usage, opening-balance usage, and journal usage.
3. Create a mapping only when exactly one canonical role and one preserved historical identity are justified.
4. Use historical_compatibility for legacy rows that must remain referenced by posted journals or bank accounts.
5. Use canonical_identity only where the identity is deterministic and current runtime authority is established.
6. Leave conflicts in manual_review with reason codes.
7. Make replay idempotent by business, legacy ID, canonical role, and current chart fingerprint.
8. Re-read mappings and verify journal/account IDs after completion.

No mapping should be created for a code solely because its text matches another row. The existing 1131 bank/cash identity and every account with reconciliation or opening-balance lineage require evidence-based classification.

## Financial read inventory

The exact owner-filtered helpers identified in Report 229 are:

- apps/api/src/store.js: listBankAccountsForUser
- apps/api/src/store.js: getBankAccount
- apps/api/src/store.js: listAccountingPeriodsForUser
- apps/api/src/store.js: listOpeningBalanceSetsForUser
- apps/api/src/store.js: listFinancialYearsForUser
- apps/api/src/store.js: listYearEndClosesForUser

The index layer calls these with workspace.owner:

- apps/api/src/index.js: listBankAccounts and getBankAccount
- apps/api/src/index.js: listAccountingPeriods
- apps/api/src/index.js: listOpeningBalanceSets and its detail lookup
- apps/api/src/index.js: listFinancialYears
- apps/api/src/index.js: listYearEndCloses and reopen visibility

The correction must preserve the validated businessId and acting user membership. It must not replace tenant checks with a broad owner-or-business predicate that could expose another business.

## Business membership rules

The existing rules are suitable as the starting contract:

- business owners have owner access;
- platform admins have administrative access;
- accepted, non-removed, non-expired team members are resolved by businessId and accepted identity/email;
- owner and admin roles have full workspace permissions;
- accountant has read and writeRecords permissions but no team/settings management;
- viewer has read permission only;
- removed or expired invitations must fail closed.

The source correction should pass the authorized workspace context into financial read helpers, or add a narrowly scoped business-aware helper. It must not impersonate the owner for authorization decisions.

## Business-scoped read contract

For every financial read:

1. Resolve the requested business through resolveRecordsWorkspaceAccess.
2. Require the caller to have read permission for that business.
3. Filter by the resolved businessId.
4. Preserve historical ownerUserId fields as record metadata, not as the visibility boundary.
5. Deduplicate by stable record ID.
6. Reject omitted business context where the caller owns or can access multiple businesses and the operation is financially material.
7. Return no records for another business, even when account codes or owner IDs overlap.

This contract applies to bank/cash accounts, accounting periods, opening balances, financial years, year-end closes, and their detail/reopen visibility paths. Expense list/detail already contains a business/member-aware path and should be regression-tested rather than broadened speculatively.

## Lazy initialization assessment

Lazy account and period/FY creation does not directly cause the owner-filtered read defect or the missing mapping rows. The existing uniqueness and year-end rollover design is structurally sound:

- state accounts are idempotent by business and code;
- PostgreSQL FY rows are unique by business and financial year;
- periods are unique by business, type, and period key;
- year-end rollover creates the next FY and periods without creating a second chart.

Therefore, eager initialization is deferred. A separate initialization correction is required only if acceptance proves that a valid business can post or report without an explicit idempotent bootstrap state. No such redesign is authorized by this blueprint.

## Exact proposed file manifest

Source correction candidate:

- apps/api/src/index.js
- apps/api/src/store.js

Regression candidate:

- tests/accounting-ownership-visibility.test.js
- tests/accounting-scope-delegation.test.js
- tests/expense-accounting.test.js

Data remediation candidate:

- existing Migration 025 authority tables and transaction path in apps/api/src/postgres-accounting.js;
- no new migration file is proposed unless implementation proves the existing schema cannot represent the required evidence.

The data remediation is a separate approval boundary from the source visibility correction. No file is approved for commit by this planning report.

## Correction sequence

1. Implement and unit-test business-scoped financial read authorization only.
2. Independently accept owner, accountant, viewer, revoked-member, multi-business, duplicate-code, and historical-record behavior.
3. Run a read-only PostgreSQL mapping inventory for all affected businesses.
4. Obtain explicit approval for the idempotent Migration 025 mapping remediation.
5. Execute the data remediation only against an isolated database first; manual_review remains ledger-inert.
6. Independently verify mappings, fingerprints, historical journal IDs, totals, and tenant isolation.
7. Resume authenticated Expense browser acceptance.

The source correction and data remediation must not be combined into one uncontrolled migration.

## Test matrix

| Area | Required evidence |
|---|---|
| Owner visibility | Owner sees all financial records for selected business |
| Accountant visibility | Authorized accountant sees the same permitted business records |
| Viewer visibility | Viewer can read but cannot perform writes/reopen actions |
| Unauthorized user | Another business user receives denial or empty scoped result |
| Revoked/expired member | Access fails closed immediately |
| Multiple businesses | Same owner’s selected business never mixes records |
| Duplicate account codes | Resolver selects only the authorized preserved identity |
| Legacy journals | Historical journal lines remain visible with original account IDs |
| Canonical journals | Canonical records remain visible in the same business scope |
| Deduplication | A record appears once despite legacy/canonical projections |
| Totals | Trial balance, reports, and bank summaries do not change |
| Missing mapping | Mapping absence blocks affected authority, not historical reads |
| Ambiguous mapping | Manual review; no journal or account mutation |
| Mapping replay | Same fingerprint replays without duplicate rows |
| Migration preservation | Completed/manual_review semantics remain fail-closed |
| FY isolation | FYs, periods, closes, and reports remain business-scoped |

Unit tests should cover authorization and projection logic. PostgreSQL tests should cover mapping uniqueness, transaction replay, RLS, persistence/reload, and concurrent claims. Browser acceptance should cover owner and accountant views plus Expense creation only after the accounting authority gate is complete.

## Risks and stop conditions

Stop without writing data if:

- a legacy account has more than one plausible canonical role;
- bank or reconciliation lineage conflicts with the proposed mapping;
- a mapping would require changing a posted journal account ID;
- a fingerprint is stale or a completed migration has missing required evidence;
- team-member access cannot be expressed by businessId and role;
- a read projection cannot distinguish two businesses with the same account codes;
- PostgreSQL persistence or transaction locking cannot be verified.

## Final verdict

OWNERSHIP REMEDIATION PLAN CONFIRMED — CONTROLLED IMPLEMENTATION READY

The next authorized action is the narrowly scoped source-level financial read correction. Migration 025 data remediation requires a separate explicit approval after its read-only inventory is complete.
