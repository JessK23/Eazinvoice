# Phase 3E.12Q — Independent Shared Ledger Authority Acceptance

Package: ACCT-EXPENSE-01
Mode: Independent read-only acceptance
Baseline: main; expected HEAD and origin/main fc5b196942249c61cb953f96f94195718a44b4f3
Database: eazinvoice_test only
Source/database writes: None
Expense creation or reversal: None
Staging, commit, push, deployment: None

## Final verdict

SHARED RESOLVER ACCEPTED — ACCOUNTING OWNERSHIP REMEDIATION STILL REQUIRED

The new resolver is independently accepted for the tested Expense and actual bank/cash boundary. It correctly requires business scope, preserves legacy state identities, accepts a matching canonical identity, and rejects cross-business identities.

The full accounting ownership problem is not closed. Durable Migration 025 mappings are absent for biz_0014, parallel legacy and canonical PostgreSQL rows remain active, and owner-based financial read helpers can omit authorized team members. These findings keep the full Expense browser financial gate closed.

## Acceptance results

### Shared resolver

Accepted for the implemented scope.

- Canonical biz_0014 identities for 5100, 5300, 1120, and 1131 resolved to the corresponding preserved state accounts acct_0148, acct_0150, acct_0151, and acct_0152.
- Account resolution remained restricted to active state accounts belonging to biz_0014.
- A canonical identity containing another business was rejected with “Ledger account does not belong to this business.”
- Missing, mismatched, duplicate, and ambiguous identities remain fail-closed by source inspection and focused tests.

### PostgreSQL identity and Migration 025

The isolated database was verified as eazinvoice_test with role postgres.

For biz_0014, PostgreSQL contains parallel active identity forms for most core codes:

- legacy acct_* rows with business_id = biz_0014 and company_id null;
- canonical usr_0014:biz_0014:code rows with company_id = biz_0014 and business_id null.

Migration AUTH-ACCOUNTING-MIGRATE-01A is marked completed with the current chart fingerprint. The durable eazinvoice_accounting_authority_mappings count for biz_0014 is zero.

Therefore, the resolver’s state-backed compatibility behavior is safe for the tested boundary, but the durable migration mapping authority is incomplete. No mapping or journal data was changed.

### Expense resolution

Accepted at source level and focused-test level:

- Expense account resolution uses the shared authority.
- Debit Expense and credit actual Bank/Cash behavior is preserved.
- Canonical account IDs map to the preserved legacy state identities.
- Cross-business account identities fail closed.
- No Expense or journal was created during this acceptance.

### Bank/cash resolution

Accepted for the tested state-backed boundary:

- Actual bank/cash selection remains business-scoped.
- Clearing account 1110 is not accepted as an actual funding destination.
- Existing fixture links bacc_0011 → acct_0151 / 1120 and bacc_0012 → acct_0152 / 1131 were preserved.
- No bank, cash, opening-balance, or journal record was modified.

### Tenant isolation

The tested canonical cross-business identity was rejected. Workspace delegation tests also passed. This is sufficient for the reviewed resolver boundary, but it does not prove every PostgreSQL consumer has identical durable scope behavior.

### Team-member visibility

Not accepted as complete. The source still shows owner-based filtering in:

- listBankAccountsForUser;
- getBankAccount;
- listFinancialYearsForUser;
- listYearEndClosesForUser;
- listAccountingPeriodsForUser.

The API validates a business workspace before calling these helpers but passes the workspace owner into them. An authorized member may therefore be unable to see financial records for a shared business. This is a visibility/ownership defect requiring a separate correction; it is not evidence that the member can cross into another tenant.

### Cross-workflow coverage

The resolver is used by the corrected Expense account and actual bank/cash boundary. Report 227 explicitly did not change provider settlement, opening-balance, reconciliation, or reporting consumers. Those consumers require a separate compatibility audit before the shared authority can be declared complete.

## Regression evidence

The independent focused command:

node --test tests/expense-accounting.test.js tests/accounting-scope-delegation.test.js tests/accounting-authority-migration.test.js

Result: 18 passed, 0 failed.

The passing cases covered:

- canonical chart roles and legacy 1110 classification;
- Migration 025 authority surfaces;
- business-to-company scope delegation;
- canonical account resolution to preserved state identity;
- cross-business rejection;
- Expense atomicity, idempotency, cash sufficiency, reversal and reconciliation protection.

No full-suite or live multi-process ownership claim is made. Earlier broader test runs remain affected by the known Windows localhost EACCES listener restriction.

## Required next package

Phase 3E.12R should produce the minimum accounting-ownership remediation plan covering:

1. durable legacy-to-canonical mappings for every affected business without rewriting posted journal account IDs;
2. one explicit runtime authority for state and PostgreSQL consumers;
3. business-scoped financial reads for authorized team members;
4. fail-closed behavior when a selected business is omitted for multi-business financial operations;
5. explicit, idempotent initialization expectations for charts, financial years, and periods;
6. cross-workflow acceptance for opening balances, settlements, Banking, reversals, and reports.

Only after that remediation plan and its implementation acceptance should the authenticated Expense browser workflow be resumed.

## Safety confirmation

No source modifications were made by this acceptance. No test modifications, database writes, financial posts, migrations, staging, commit, push, deployment, production access, or Render changes occurred.
