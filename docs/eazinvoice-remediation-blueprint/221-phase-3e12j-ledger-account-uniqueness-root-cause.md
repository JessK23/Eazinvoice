# Report 221 — Phase 3E.12J Ledger Account Uniqueness Root Cause

## Final verdict

**ROOT CAUSE CONFIRMED — NARROW SOURCE CORRECTION REQUIRED**

The retained bank/cash fixtures and opening journal are valid. The `/accounting/accounts` failure is caused by a workspace-scope mismatch in the PostgreSQL ledger-account read path.

## Baseline and isolation

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- Baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Database: `eazinvoice_test`
- PostgreSQL host: `::1`, port `5432`
- No source, test, index, or database data changes were made.
- No fixture cleanup or retrying account provisioning was performed.

## Exact index definition

`eazinvoice_ledger_accounts_scope_code_idx` is a unique index on:

```sql
(coalesce(owner_user_id, ''), coalesce(company_id, ''), account_code)
```

It enforces uniqueness per owner scope, company scope, and account code. The index itself is correct and must not be weakened or dropped.

## Existing account state

For business `biz_0014` and owner `usr_0014`:

| Record | ID | Company scope | Code | Type | Status |
|---|---|---|---|---|---|
| Bank ledger | `acct_0151` | NULL | `1120` | asset/debit | active |
| Cash ledger | `acct_0152` | NULL | `1131` | asset/debit | active |

These rows are linked to:

- Bank account `bacc_0011`, ledger `1120`, ₹20,000 opening funding.
- Cash account `bacc_0012`, ledger `1131`, ₹10,000 opening funding.

Read-only duplicate inspection found no duplicate rows under the index key.

The posted opening journal `ob_0012` / opening set `obs_0001` remains balanced at ₹30,000 debit and ₹30,000 credit.

## Failure reconstruction

1. Phase 3E.12H created the bank and cash accounts through the supported store/API path.
2. That path created legacy-compatible ledger rows `1120` and `1131` with `company_id = NULL`.
3. The opening-balance API posted the balanced journal without changing those account identities.
4. The Web Expense form requested `/accounting/accounts` with `businessId=biz_0014`.
5. The server route passed the query parameters into `api.getLedgerAccounts`.
6. `apps/api/src/index.js` resolves the workspace but calls the PostgreSQL adapter without translating `businessId` into the adapter’s expected `companyId` option.
7. `apps/api/src/postgres-accounting.js:listAccounts()` calls `ensureDefaultAccounts(ownerUserId, companyId)`, with `companyId = null`.
8. `ensureDefaultAccounts()` includes legacy compatibility account `1120` and attempts to insert it in owner `usr_0014`, NULL company scope.
9. Existing `acct_0151` already occupies that exact unique key, producing the observed violation.

The error is therefore reproducible from code and persisted state without another write attempt.

## API execution and read-side effect

The failing operation is a GET, but the PostgreSQL adapter’s account-listing path is not read-only: `listAccounts()` first calls `ensureDefaultAccounts()`, which performs inserts/upserts. That materialization is intended to be idempotent, but the missing company-scope translation makes it unsafe for this legacy bank-account state.

The bank-account endpoint itself returned the two retained accounts successfully. The ledger-account endpoint failed before the Expense form could combine both authorities.

## Tenant and scope assessment

The unique index’s scope is internally consistent. The mismatch is between:

- the application route’s workspace/business vocabulary (`businessId`), and
- the PostgreSQL adapter’s accounting vocabulary (`companyId`).

Passing NULL instead of `biz_0014` does not weaken tenant isolation; it selects the wrong scope and collides with legacy account materialization. The correction must preserve business-scoped account resolution, not broaden the query or relax uniqueness.

## Financial integrity

Read-only verification confirmed:

- bank and cash account ownership is `biz_0014` / `usr_0014`;
- both accounts are active and INR-denominated;
- opening journal `ob_0012` is posted and balanced;
- no Expense or reversal exists from the browser attempt;
- no duplicate account rows were found;
- no cross-business linkage was found.

## Root cause classification

**G — Another verified cause: businessId/companyId scope translation defect in the PostgreSQL account-listing adapter path.**

It manifests as a duplicate default-account materialization attempt, but the earliest defect is the missing translation of the already-supplied business scope.

## Minimal correction proposal

The narrow correction should normalize the resolved workspace business identifier into the PostgreSQL adapter’s `companyId` option for ledger-account reads. It must:

- preserve `biz_0014` as the company scope;
- avoid materializing defaults in the NULL scope when a business is selected;
- retain the unique index and existing account IDs;
- keep GET behavior transactionally safe and tenant-scoped;
- leave the retained bank/cash accounts and opening journal untouched.

### Proposed source file manifest

1. `apps/api/src/index.js` — normalize `businessId` to `companyId` when delegating `getLedgerAccounts`.
2. The relevant accounting/API regression test file, to be identified during implementation — cover the PostgreSQL business-scoped GET with legacy bank/cash rows and verify no duplicate materialization.
3. A narrowly scoped implementation report, if the project’s phase workflow requires one.

`apps/api/src/postgres-accounting.js` should only change if implementation confirms that the adapter itself lacks an equivalent normalization point; source inspection currently indicates the smaller fix is at the API delegation boundary.

## Required regressions

- GET `/accounting/accounts?businessId=...&workspaceOwnerUserId=...` succeeds against PostgreSQL.
- Existing bank/cash ledger rows `1120` and `1131` remain linked and visible.
- No duplicate default account is inserted on repeated GET requests.
- A different business cannot read the first business’s accounts.
- Null-scope legacy account behavior remains covered separately.
- Expense account eligibility can load both ledger and funding authorities.
- Opening journal balance and account identities remain unchanged.

## Open browser gates

Phase 3E.12H provisioned the required funding fixtures, but browser eligibility remains blocked until this source correction is independently accepted. Phase 3E.12I must still exercise creation, insufficient-cash rejection, detail, reversal, and workspace isolation.

## Final output status

- Source changes: none.
- Test changes: none.
- Database writes: none during this investigation.
- Staging/commit/push/deployment: not performed.

## Final verdict

**ROOT CAUSE CONFIRMED — NARROW SOURCE CORRECTION REQUIRED**
