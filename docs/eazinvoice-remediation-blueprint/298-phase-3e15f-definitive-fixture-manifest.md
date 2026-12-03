# Phase 3E.15F — Definitive Fixture Manifest Reconciliation

## Final verdict

**BLOCKED — DEPENDENCIES STILL INCONSISTENT**

The counting discrepancy is resolved: the explicit component list represents **39 state records**, not 38. Reusing the two existing users would leave **37 new records**. However, the current supported E2E fixture operation rejects an incomplete fixture when either requested user already exists. Therefore, the reconciled manifest cannot yet be executed through the existing setup operation without a separately authorized fixture-support correction or an alternative supported provisioning path.

## Original counting error

The previously stated 38 omitted one record from the period/opening group. The source-level itemization is:

| Component | Count |
|---|---:|
| Users, businesses, subscriptions and membership | 7 |
| Canonical ledger accounts | 20 |
| Operational ledgers | 2 |
| Bank/cash account records | 2 |
| Expense category | 1 |
| Accounting period | 1 |
| Opening-balance set | 1 |
| Opening journal | 1 |
| Journal lines | 3 |
| Period-history record | 1 |
| **Total** | **39** |

The seven identity/auth records are two users, two businesses, two subscriptions and one membership. The period/opening group is seven records, not six.

## Existing prerequisites

The read-only database reconciliation verified compatible existing users:

- `usr_0020`, active and verified Alpha candidate.
- `usr_0021`, active and verified Beta candidate.

No businesses, subscriptions, memberships, state document, generic indexed records, ledgers, bank accounts, periods, journals or journal lines exist. No ownership or accounting conflicts were found for the users.

## Definitive logical manifest

| Component | State/table location | Existing | New required | Source operation | Logical effects |
|---|---|---:|---:|---|---:|
| Alpha user | `users` / `eazinvoice_users` | 1 | 0 | Existing verified identity | 0 |
| Beta user | `users` / `eazinvoice_users` | 1 | 0 | Existing verified identity | 0 |
| Alpha business | `businesses` | 0 | 1 | `createUser` → `ensureBusinessForOwner` | 1 |
| Beta business | `businesses` | 0 | 1 | `createUser` → `ensureBusinessForOwner` | 1 |
| Alpha subscription | `subscriptions` | 0 | 1 | `createSubscription` | 1 |
| Beta subscription | `subscriptions` | 0 | 1 | `createSubscription` | 1 |
| Membership | `teamMembers` | 0 | 1 | `createTeamMember` | 1 |
| Canonical accounts | `ledgerAccounts` | 0 | 20 | `ensureDefaultAccountingAccounts` | 20 |
| Operational ledgers | `ledgerAccounts` | 0 | 2 | bank/cash account creation | 2 |
| Bank/cash records | `bankAccounts` | 0 | 2 | `createBankAccount` | 2 |
| Expense category | `expenseCategories` in serialized state and indexed projection | 0 | 1 | `createExpenseCategory` | 1 |
| Accounting period | `accountingPeriods` | 0 | 1 | `ensureAccountingPeriod` / opening-balance path | 1 |
| Opening-balance set | `openingBalanceSets` | 0 | 1 | `createOpeningBalanceSet` | 1 |
| Opening journal | `accountingJournals` | 0 | 1 | `createOpeningBalanceSet` | 1 |
| Journal lines | `accountingJournalLines` | 0 | 3 | `createOpeningBalanceSet` | 3 |
| Period history | `accountingPeriodHistory` | 0 | 1 | `createOpeningBalanceSet` | 1 |
| **Total** |  | **2 existing** | **37 new** |  | **39 total records** |

The category has no dedicated normalized `eazinvoice_expense_categories` table in the inspected schema; it is persisted in the authoritative state and represented through the generic indexed projection. That is a storage distinction, not an additional logical category record.

## Setup compatibility blocker

`createE2eFixtureLocal` checks whether either requested email already exists. If so, it only permits an idempotent replay when the businesses, subscriptions and membership are already complete; otherwise it throws an incomplete-fixture error. With the two verified users present and all related records absent, the current operation cannot create the corrected 37-record remainder.

This is a real dependency, not permission to overwrite users or create replacement identities. No source change was made in this read-only phase.

## Accounting contract

The intended missing accounting records remain:

- Alpha `biz_0020`, Beta `biz_0021`.
- Bank `bacc_0013` / ledger `acct_0153`, INR 17,850.
- Cash `bacc_0014` / ledger `acct_0154`, INR 500.
- Category `expcat_0001`.
- Opening journal: debit bank INR 17,850, debit cash INR 500, credit opening equity INR 18,350.

These records were not created or posted.

## Write-ceiling readiness and authorization

The Phase 3E.15C budget mechanism remains available, but no physical ceiling can be derived for this corrected manifest until the user-reuse path is resolved and the exact operation sequence is approved. The prior 7,649 observation must not be reused blindly; the operation count and state-save sequence will change.

Phase 3E.15D attempt `0/1` remains unused. Because the manifest changes from the prior 38-effect contract and the current setup function cannot consume the existing identities, fresh authorization is required for any fixture-support correction and subsequent validation.

## Final output

PHASE: `3E.15F`  
EXISTING USERS: `2 verified and reusable in principle`  
ORIGINAL STATED EFFECTS: `38`  
ORIGINAL LISTED EFFECTS: `39`  
CORRECTED NEW LOGICAL EFFECTS: `37` after reusing the two users  
EXISTING PREREQUISITES: `2 user records`  
MISSING REQUIRED COMPONENTS: `37 explicit non-user records`  
MANIFEST: reconciled, but current setup path incompatible with existing-user reuse  
WRITE CEILING: blocked pending setup-path resolution  
PHASE 3E.15D ATTEMPT: `0/1` remains unused  
DATABASE WRITES: `0`  
SOURCE CHANGES: none  
STAGING: unchanged  
COMMIT: not performed  
PUSH: not performed  
DEPLOYMENT: not performed  
FINAL VERDICT: **BLOCKED — DEPENDENCIES STILL INCONSISTENT**
