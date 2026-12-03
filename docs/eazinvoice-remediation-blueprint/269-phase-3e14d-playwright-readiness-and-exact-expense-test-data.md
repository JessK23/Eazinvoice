# Phase 3E.14D — Local Playwright Readiness and Exact Expense Test Data

## Final verdict

**PLAYWRIGHT INSTALL PLAN AND EXACT EXPENSE TEST MANIFEST READY FOR APPROVAL**

No database writes, browser submissions, source changes, configuration changes or dependency changes were made.

## Baseline

- Branch: `main`.
- HEAD: `fc5b196942249c61cb953f96f94195718a44b4f3`.
- Staging index: empty.
- Database: `eazinvoice_test`, PostgreSQL 17.11.
- State version: `60`.
- Alpha: `biz_0020`, actor `usr_0020`.
- Beta: `biz_0021`.
- `exp_0012`: preserved.
- Current Alpha cash balance: ₹500.

## Local Playwright readiness

The repository already includes Playwright 1.62.1 and the existing configuration uses:

- Frontend/API base: `http://localhost:3001`.
- Standard Web configuration: `playwright.config.js`.
- Live E2E configuration: `playwright.live.config.js` on port 3101.
- Existing browser specifications under `tests/web/`.

The matching browser installation command is:

```powershell
.\node_modules\.bin\playwright.cmd install chromium
```

This command was identified but not executed. It is the only local environment setup currently required for the existing Playwright runtime. The Codex In-app Browser remains unsuitable for Windows localhost access.

After installation, the read-only smoke command should be:

```powershell
node .\scripts\playwright-local-smoke.mjs
```

That smoke script does not currently exist and must not be invented or run as part of this report. The equivalent approved smoke procedure is to launch Chromium with the repository Playwright package and navigate only to `http://localhost:3001/` and `/health`, without submitting forms. The script or command should be prepared separately if needed.

## Existing funding accounts and categories

Verified Alpha funding accounts:

| Type | Account ID | Ledger ID | Code | Current balance | Status |
|---|---|---|---|---:|---|
| Bank | `bacc_0013` | `acct_0153` | `1120` | ₹17,850 | Active |
| Cash | `bacc_0014` | `acct_0154` | `1131` | ₹500 | Active |

Verified active categories:

| Category | ID | Expense ledger |
|---|---|---|
| Office Supplies | `expcat_0001` | `usr_0020:biz_0020:5100` |
| Provider Fees | `expcat_0002` | `usr_0020:biz_0020:5300` |

Beta has no financial ledger, category, bank/cash, Expense or journal writes.

## Proposed exact browser test manifest

The values below are proposed synthetic test values and require explicit user approval before execution.

### Read-only scenarios

| ID | Route/surface | Actor / business | Expected result | Writes |
|---|---|---|---|---:|
| `RO-EXP-001` | `/apps/web/dashboard.html#expenses` | `usr_0020` / `biz_0020` | Existing four Expenses, including `exp_0012`, display from PostgreSQL | 0 |
| `RO-EXP-002` | `/apps/web/dashboard.html#expense-create` | `usr_0020` / `biz_0020` | Existing categories and exact ledger/funding identities load | 0 |
| `RO-EXP-003` | `/apps/web/dashboard.html#report-expenses` | `usr_0020` / `biz_0020` | Expense/report values match PostgreSQL without duplicate journal counting | 0 |
| `RO-EXP-004` | Same surfaces under Alpha session | `usr_0021` / `biz_0021` | Alpha records are not visible; Beta remains unchanged | 0 |

### Successful browser journey — proposed values

| ID | Exact value |
|---|---|
| `UI-EXP-001` | Route: `/apps/web/dashboard.html#expense-create` |
| Actor / business | `usr_0020` / `biz_0020` |
| Category | `expcat_0002` / Provider Fees → `usr_0020:biz_0020:5300` |
| Funding | `bacc_0013` / bank → `acct_0153` |
| Payee | **Proposed — user approval required:** `Phase 3E.14D Browser Payee` |
| Amount | **Proposed — user approval required:** ₹250 INR |
| Expense date | **Proposed — user approval required:** `2026-10-13` |
| Description | **Proposed — user approval required:** `Phase 3E.14D browser Expense` |
| Idempotency key | `exp-3e13v-browser-001` from Report 264 |
| Expected result | Expense recorded through the browser |
| Expected writes | 4 logical: Expense, event, journal, two journal lines |
| Expected bank balance | ₹17,850 → ₹17,600 |

### Controlled browser reversal — proposed values

| ID | Exact value |
|---|---|
| `UI-EXP-002` | Reverse the newly created browser Expense only |
| Actor / business | `usr_0020` / `biz_0020` |
| Reversal idempotency key | `exprev-3e13v-browser-001` from Report 264 |
| Reason | `Phase 3E.13Y browser reversal` from Report 264 |
| Expected result | Original Expense becomes reversed; original record remains immutable |
| Expected writes | 6 logical: reversal, event, journal, two compensating lines, and linked state update |
| Expected bank balance | ₹17,600 → ₹17,850 |

Total proposed successful browser writes: **10 logical writes**. No other successful financial write is proposed.

### Insufficient-cash rejection — proposed zero-write check

| ID | Exact value |
|---|---|
| `NEG-EXP-001` | Cash Expense using `bacc_0014` / `acct_0154` |
| Category | `expcat_0002` / Provider Fees |
| Amount | **Proposed — user approval required:** ₹501 INR, strictly above current ₹500 cash |
| Payee / date / key | Must be explicitly approved before execution; not submitted here |
| Expected result | Backend rejection before persistence |
| Expected writes | 0 |
| Expected cash balance | Remains ₹500 |

## Financial effects and limits

The successful journey uses bank funding, avoiding dependence on the ₹500 cash balance. After creation and reversal, the bank balance and Expense ledger return to their pre-test values. The negative cash check must remain a zero-write operation and must not use the previous ₹9,500 scenario.

The proposed maximum is **10 logical writes**, subject to fresh authorization. The prior 10-write authorization is not reusable.

## Required approvals before execution

1. Approve installation of the matching Playwright Chromium runtime using the command above.
2. Approve the proposed payee, date, amount, description and bank funding choice.
3. Approve the ₹501 cash rejection test and its exact payee/date/idempotency values.
4. Issue a fresh authorization for up to 10 successful logical writes, with Beta and all existing Alpha records protected.

## Safety result

- Database writes: 0.
- Browser financial submissions: 0.
- Chromium installed: No.
- Source/configuration/dependency changes: None.
- Cleanup, migration, staging, commit, push and deployment: Not performed.

