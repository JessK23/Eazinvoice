# Phase 3E.13E — Final Expense Acceptance Preparation

## Final verdict

**READY FOR EXPLICIT FRESH-FIXTURE PROVISIONING AUTHORIZATION**

The repository contains sufficient supported application workflows to define a reproducible Expense acceptance fixture. No fixture records were created in this preparation phase.

## Safety and baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- Current `.env.test.local` remains the only authorized test connection for this plan.
- Normal `.env` / `eazinvoice` is excluded.
- No database writes, source edits, configuration edits, staging, commit, push, or deployment occurred.

## Existing supported authorities inspected

The preparation review confirmed these application-level authorities:

- Business/workspace creation and authorization through the existing API/store boundary.
- Business Chart of Accounts initialization through the existing accounting authority.
- Expense category creation and update through the existing category authority, with exact `defaultLedgerAccountId` validation.
- Bank/cash account creation through the existing bank-account authority, preserving the persisted `ledgerAccountId`.
- Opening-balance posting through the existing opening-balance authority.
- Expense creation and reversal through the accepted Expense authority.
- Financial reporting through the existing reporting service and business-scoped reads.
- E2E session provisioning through the guarded local test fixture mechanism.

No direct SQL insertion is part of the proposed fixture procedure.

## Prospective fixture manifest

The following is a plan for the separately authorized execution. IDs must be returned by the supported APIs and verified; they must not be invented or copied from the historical `biz_0014` manifest.

### Environment

- Database: `eazinvoice_test` only.
- Connection: `.env.test.local` only, with identity checked before every write group.
- Application mode: local test/PostgreSQL mode using the existing guarded configuration.
- Migration/schema: use the existing guarded initialization procedure only if the current test schema requires it; do not rerun Migration 025 blindly and do not touch `eazinvoice`.

### Synthetic identity and business

- One synthetic owner/test identity created or provisioned through the existing E2E/application authority.
- One new synthetic business created through the supported business workflow.
- One separate synthetic team member may be provisioned for visibility and tenant-isolation checks.
- Record the generated user, business and membership IDs in a sanitized execution manifest.

### Chart and Expense categories

- Confirm the business-owned Chart of Accounts is initialized by the supported workflow.
- Resolve eligible expense accounts from the business-scoped accounting API; do not assume global code uniqueness.
- Create one active category, for example `E2E Operating Expense`, linked to the exact returned expense `ledgerAccountId`.
- Verify account type `expense`, debit normal balance, active status, business ownership, and category linkage.
- Do not insert Migration 025 mappings and do not force operational bank/cash ledgers into canonical mappings.

### Funding accounts and opening balances

- Create one synthetic bank account and one synthetic cash account through the existing bank/cash authority.
- Verify each account’s persisted `ledgerAccountId`, business ownership, active status and account type.
- Establish opening balances through the supported opening-balance/accounting workflow, not direct ledger or SQL writes.
- Use bounded synthetic balances sufficient for the tests, with exact amounts recorded before execution and reconciled afterward.
- Verify the opening journal is balanced and that no account-code fallback is used in book projection.

### Expense transaction set

The execution phase should create only the minimum records needed for acceptance:

1. One bank-funded direct Expense using the category, with a unique idempotency key.
2. One cash-funded direct Expense using the same category authority and a distinct idempotency key.
3. One insufficient-cash attempt that must produce no Expense, journal or balance mutation.
4. One idempotent replay of a successful request that must not duplicate records.
5. One controlled reversal with a meaningful reason.
6. One reconciliation-protected reversal attempt, if the supported test workflow can establish that state without direct database manipulation.

The exact amounts, dates and generated IDs must be captured by the execution report. No historical `biz_0014` identity or `acct_0148`/`acct_0150` mapping is implied by this fresh fixture.

## Acceptance plan

The next authorized execution must verify, separately and together:

- Database identity before each write group and after completion.
- Business and team-member authorization with cross-business isolation.
- Category-to-ledger identity and rejection of mismatched account IDs.
- Persisted bank/cash ledger identity and PostgreSQL book projection.
- Balanced Expense journal: debit category-linked expense ledger, credit selected bank/cash ledger.
- Atomic rejection for insufficient cash, invalid period, invalid account and malformed input.
- Idempotent replay without duplicate Expense or journal.
- Reversal reason, immutable posted records, reconciliation protection and reversal journal.
- Expense reporting without double-counting direct Expenses or reversals.
- PostgreSQL persistence/reload and authenticated Chromium workflow from category selection through detail and reversal.
- Final invariant counts for businesses, accounts, journals, journal lines, Expenses, reversals and categories.

## Explicit exclusions

- No writes to `eazinvoice` or any production database.
- No Render deployment or production configuration changes.
- No direct SQL fixture inserts, copying rows between databases, or fabricated historical IDs.
- No rerun of completed Migration 025 merely to create test data.
- No remediation of the missing historical `biz_0014` mappings in this fresh-fixture phase.
- No mapping for `1120` or operational cash ledger `1131`.
- No GST, FX, A/P, reimbursements, recurring expenses, approvals or PO/WO financial matching.

## Required authorization before execution

The next phase must explicitly authorize controlled writes to `eazinvoice_test` for the synthetic fixture and must name the provisioning procedure, cleanup/retention policy, maximum record scope, and rollback or isolation plan. It must stop if the database identity, schema state, business ownership, or generated account lineage is ambiguous.

Fresh-fixture acceptance will validate the current Expense implementation. It will not claim that the historical Migration 025 mapping manifest for `biz_0014` has been repaired.

