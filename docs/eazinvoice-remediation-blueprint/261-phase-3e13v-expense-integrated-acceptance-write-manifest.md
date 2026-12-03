# Phase 3E.13V — Final Expense Integrated Acceptance Write Manifest

## Final verdict

**EXPENSE ACCEPTANCE MANIFEST READY — EXPLICIT FINANCIAL TEST-WRITE AUTHORIZATION REQUIRED**

This report defines the smallest complete live acceptance plan using the existing fixtures. It performs no writes. Financial writes are proposed only for Alpha business `biz_0020`; Beta business `biz_0021` remains a clean tenant-isolation control.

## Baseline and environment

- Branch: `main`
- Expected source baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Database: `eazinvoice_test`
- Role: `eazinvoice_test_runtime`
- PostgreSQL: `17.11`, local `::1:5432`
- Authoritative state version: `46`
- Security gate: accepted by Report 260
- Source/configuration/database changes during this phase: none

## Current fixture state

| Entity | `biz_0020` | `biz_0021` |
|---|---:|---:|
| Business-scoped ledger accounts | 0 | 0 |
| Accounting authority migrations | 0 | 0 |
| Authority mappings | 0 | 0 |
| Financial years | 0 | 0 |
| Bank/cash accounts | 0 | 0 |
| Expense categories | 0 | 0 |
| Opening balance sets | 0 | 0 |
| Expenses | 0 | 0 |
| Journals/journal lines | 0 | 0 |
| Expense reversals | 0 | 0 |

Owners are `usr_0020` and `usr_0021`, respectively. `team_0005` gives Alpha access to Beta; Beta has no access to Alpha.

## Initialization plan — Alpha only

All initialization must use the existing authenticated application authorities. No direct SQL, migration rerun or guessed account code is permitted.

1. Run the existing accounting-authority initialization for `biz_0020` using owner `usr_0020`.
2. Expected authoritative chart: **20 canonical accounts plus 3 legacy compatibility accounts = 23 ledger accounts**.
3. Expected account identity is deterministic from the existing contract: `<ownerUserId>:<businessId>:<code>`, for example `usr_0020:biz_0020:5100` and `usr_0020:biz_0020:5300`.
4. Expected authority marker: one completed `AUTH-ACCOUNTING-MIGRATE-01A` row for `biz_0020`, with the current chart fingerprint.
5. Expected authority mappings: zero for this fresh business. No historical `biz_0014` mapping is recreated, and no mapping is forced for operational bank/cash ledgers.
6. No financial year row is required by the direct Expense implementation. The first posting date creates one open accounting period through the existing period authority.

`biz_0021` receives no initialization. This preserves it as the cross-business control.

## Expense prerequisites — Alpha only

Create through supported workflows, using deterministic labels and returned persisted IDs:

| Proposed operation | Expected logical writes | Required relationship |
|---|---:|---|
| Create `Office Supplies` category | 1 category | `ledgerAccountId = usr_0020:biz_0020:5100` |
| Create `Provider Fees` category | 1 category | `ledgerAccountId = usr_0020:biz_0020:5300` |
| Create bank funding account | 1 bank account + 1 operational bank ledger | Returned `ledgerAccountId` must be persisted and business-owned |
| Create cash funding account | 1 bank/cash account + 1 operational cash ledger | Returned `ledgerAccountId` must be persisted and business-owned |
| Post opening balance | 1 opening-balance set, 1 journal, 3 lines, 1 period, 1 period-history row | Debit bank ₹20,000; debit cash ₹10,000; credit opening-balance equity ₹30,000 |

The bank and cash ledger IDs are returned by the creation workflow and become the only accepted funding identities. Expected fresh fixture codes are implementation-derived, not input assumptions: bank creation may allocate `1120`; subsequent cash creation may allocate `1131`. The acceptance must assert persisted IDs and business ownership rather than rely on codes.

The opening journal must balance at ₹30,000 and must use the actual persisted bank, cash and opening-balance-equity ledger IDs. No clearing account is used.

## Category-management checks

These are rejection or controlled-state checks, not additional financial postings:

- Duplicate `Office Supplies` creation: reject, zero new rows.
- Invalid or cross-business ledger ID: reject, zero new rows.
- Set `Provider Fees` inactive: one category update; posting through it must reject.
- Reactivate `Provider Fees`: one category update; posting may proceed afterward.

## API posting and reversal manifest

All amounts are INR, zero tax, and use Alpha actor `usr_0020`. Every request has a unique deterministic idempotency key.

| Scenario | Proposed writes | Expected financial effect |
|---|---:|---|
| Valid bank Expense `exp-3e13v-bank-001`, ₹1,250, Office Supplies | 1 Expense, 1 financial event, 1 journal, 2 lines | Debit 5100 ₹1,250; credit returned bank ledger ₹1,250 |
| Valid cash Expense `exp-3e13v-cash-001`, ₹700, Provider Fees | 1 Expense, 1 event, 1 journal, 2 lines | Debit 5300 ₹700; credit returned cash ledger ₹700 |
| Retry `exp-3e13v-cash-001` with identical payload | 0 | Idempotent replay; no balance or journal change |
| Valid reversal of cash Expense, `exprev-3e13v-cash-001` | 1 reversal, 1 event, 1 journal, 2 lines | Exact inverse of the ₹700 journal; original Expense becomes reversed |
| Second bank Expense `exp-3e13v-bank-002`, ₹900 | 1 Expense, 1 event, 1 journal, 2 lines | Establishes a bank Expense for reconciliation protection |
| Match bank Expense through existing Banking workflow | 1 statement batch, 1 statement line, 1 reconciliation match | No additional accounting posting |
| Attempt reversal of matched bank Expense | 0 | Reject; no reversal, journal or balance mutation |
| Duplicate reversal of the valid cash Expense | 0 | Reject or idempotent replay according to the existing reversal contract; no second reversal |

The first valid bank Expense remains available for reporting/reversal evidence only if the existing workflow permits reversal before reconciliation. The second bank Expense is the explicitly reconciled reversal-guard case.

## Rejection-only scenarios

Each must be executed with a fresh idempotency key and verified to produce zero Expense, event, journal, line, balance or category mutations:

- Inactive category.
- Client-supplied ledger mismatch.
- Invalid category ID.
- Cross-business category or ledger ID from `biz_0021`.
- Beta actor attempting Alpha Expense creation.
- Cash Expense exceeding the remaining cash balance: after ₹700 cash use, request ₹9,500 against ₹9,300 remaining.
- Non-zero tax, foreign currency, missing payee, invalid date or missing idempotency key.

## Browser acceptance writes

API tests must complete before browser mutation testing. Browser acceptance must reuse the persisted Alpha categories and funding accounts and must not recreate them.

One deterministic browser-only journey is authorized for a later execution:

1. Load authenticated Purchases → Expenses as Alpha.
2. Create one additional cash Expense, `exp-3e13v-browser-001`, ₹250, using `Provider Fees`.
3. Verify list/detail/category/ledger/funding values.
4. Reverse it with reason `Phase 3E.13V browser reversal` and idempotency key `exprev-3e13v-browser-001`.
5. Verify reversal-aware reporting and persistence after reload.

Expected browser logical writes: 1 Expense, 1 event, 2 journals, 4 journal lines, 2 events total across posting and reversal, and 1 reversal record. No browser category, bank, opening-balance or duplicate fixture writes are permitted.

## Reporting and integrity assertions

After each accepted mutation and after final reversal:

- Journal debits equal credits.
- Expense debit uses the category’s persisted `ledgerAccountId`.
- Expense credit uses the persisted bank/cash ledger identity.
- Reversal nets the original Expense without editing the immutable original journal.
- Category- and ledger-wise reports reconcile to posted, non-reversed activity.
- Supplier bills/payments are unchanged and not double-counted.
- Alpha totals do not appear in Beta reads.
- Rejected requests leave no partial records.

## Stop rules and rollback

Stop immediately on wrong database identity, missing/mismatched business authorization, unexpected lazy writes, ambiguous ledger identity, unbalanced journal, cross-business record, failed idempotency, or any unexpected record count. Do not delete or repair records automatically. Preserve evidence and require separate authorization for cleanup.

The execution must use the application’s transactional mutation and idempotency mechanisms. No database reset, direct SQL insert, Migration 025 rerun, historical mapping repair, production access or Render deployment is included.

## Proposed write total

Expected logical maximum for the complete Alpha acceptance, excluding zero-write rejection tests:

- Initialization and prerequisites: 35 logical writes (23 ledger accounts, 1 authority migration, 2 operational ledger/account pairs, 1 opening set, 1 opening journal, 3 opening lines, 1 accounting period, 1 period-history row).
- Categories and controlled state transitions: 4 writes (2 inserts, inactive update, reactivation update).
- API financial scenarios: 23 writes (3 Expenses, 3 posting events, 3 posting journals, 6 posting lines, 1 reversal, 1 reversal event, 1 reversal journal, 2 reversal lines, 1 statement batch, 1 statement line, 1 reconciliation match).
- Browser journey: 10 logical writes (1 Expense, 1 posting event, 2 journals, 4 lines, 1 reversal, 1 reversal event).
- **Total proposed logical writes: 72.**

Adapter projection rows and timestamps are implementation consequences of these logical operations, not additional independent authorization. If the actual schema reports a different write shape before execution, stop and revise the manifest.

## Explicit authorization request

A later phase must explicitly authorize this exact manifest against `eazinvoice_test`, limited to Alpha `biz_0020`, with Beta `biz_0021` preserved as a clean isolation control. This report itself authorizes no writes.

## Final output

- Database writes: **none**
- Source changes: **none in this phase**
- Staging/commit/push/deployment: **not performed**
- Report: `261-phase-3e13v-expense-integrated-acceptance-write-manifest.md`
