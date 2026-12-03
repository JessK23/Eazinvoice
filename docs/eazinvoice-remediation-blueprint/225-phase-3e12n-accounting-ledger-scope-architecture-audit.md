# Phase 3E.12N — Accounting Ledger Scope and Resolution Architecture Audit

## Verdict

**PREREQUISITE CORRECTION REQUIRED — SHARED LEDGER AUTHORITY ALIGNMENT**

This read-only audit followed the Phase 3E.12I browser failure across account listing, Expense posting, provider settlement/accounting helpers, bank-account mappings, opening balances, journal/reporting filters, and PostgreSQL persistence. No source or database changes were made.

## Environment evidence

- Database: `eazinvoice_test`
- Database role: `postgres` (test-environment privilege limitation remains documented)
- Business inspected: `biz_0014`
- Owner inspected: `usr_0014`
- Existing opening journal: one `opening_balance` journal for the business
- Existing bank/cash fixtures remain intact and no Expense was created

## Confirmed structural inconsistency

The isolated PostgreSQL ledger contains two active identity forms for the same account codes:

| Account family | Legacy row | Canonical business-scoped row |
|---|---|---|
| 1100 / 1110 / 2110 | `acct_*`, `business_id = biz_0014`, `company_id = NULL` | `usr_0014:biz_0014:*`, `company_id = biz_0014`, `business_id = NULL` |
| 5100 / 5300 | `acct_0148` / `acct_0150`, `business_id = biz_0014`, `company_id = NULL` | `usr_0014:biz_0014:5100` / `...:5300`, `company_id = biz_0014`, `business_id = NULL` |
| 1120 / 1131 | `acct_0151` / `acct_0152`, `business_id = biz_0014`, `company_id = NULL` | business-scoped compatibility rows may also exist by chart synchronization |

The uniqueness index is scoped by `(owner_user_id, company_id, account_code)`, so these rows are not duplicates under the database constraint. They are nevertheless competing semantic identities when the application resolves accounts by `businessId` or code.

The bank fixture explicitly references legacy ledger rows:

- `bacc_0011` → `acct_0151` / code `1120`
- `bacc_0012` → `acct_0152` / code `1131`

## Source-path findings

1. **Account listing** uses `getLedgerAccounts()` with the Phase 3E.12K `businessId → companyId` delegation and PostgreSQL `listAccounts()`. It therefore returns canonical rows where `company_id = biz_0014`.

2. **Expense posting** uses the authoritative state store's `resolveExpenseAccounts()`. It filters state accounts by `account.businessId === business.id` and requires exactly one candidate. With both legacy and canonical representations present in state, `5100`/`5300` are ambiguous and the request fails before persistence.

3. **Bank/cash funding** uses state `bankAccount.ledgerAccountId` and then resolves the associated state ledger account. Existing fixtures point to legacy account IDs, while the Web account selector exposes canonical account IDs. These are not one consistent identity contract.

4. **Accounting-service settlement and other journal helpers** generally filter state accounts by `businessId` and account code/role. Provider fee, GST, clearing, bank, opening-balance, and reporting paths therefore need to be checked against the same resolver; they cannot safely assume that a code uniquely identifies one row across both scope forms.

5. **Migration 025 and PostgreSQL adapter paths** intentionally preserve legacy compatibility mappings while materializing canonical company-scoped accounts. The mapping is not currently presented as one shared runtime account-resolution authority for every state-based posting path.

## Impact matrix

| Operation | Current authority | Risk/status |
|---|---|---|
| Account listing | PostgreSQL `company_id` scope | Displays canonical accounts; not enough to authorize state posting |
| Expense create/reverse | State `businessId` + exact-one candidate | Blocks on ambiguity; safe rejection, but workflow unusable |
| Bank/cash funding | Bank row → legacy ledger ID | Can diverge from listed canonical account identity |
| Provider settlement | State account code/role filters | Requires shared resolution audit before relying on it |
| Opening balances | Mixed normalized/state paths | Must preserve historical ledger identity and avoid double authority |
| Reports/trial balance | Business-filtered state rows | Must report the same canonical identity used for posting |

## Required unified contract

Before another implementation retry, the application needs one explicit resolver with these properties:

- Input: authorized `businessId`, account code or canonical role, and operation purpose.
- Scope: business-scoped authority first, with an explicit Migration 025 legacy mapping only where historical records require it.
- Result: exactly one active account identity, including its canonical ID, code, role, type, normal balance, and legacy mapping lineage.
- Ambiguity: fail closed with a structured authority error; never first-match or silently merge scopes.
- Legacy behavior: preserve owner-only/no-business workflows through a separately explicit compatibility path.
- Bank linkage: validate that each bank/cash account points to the resolver-selected ledger identity or to an approved immutable legacy mapping; do not silently rewrite historical journal lines.
- Consumers: Expense, reversal, provider settlement, GST, payment/receipt journals, opening balances, bank reconciliation projections, and financial reports must use the same authority or an explicitly documented historical-read adapter.

## Correction boundary

The next implementation should be a narrow shared ledger-resolution correction, not a browser workaround and not a database cleanup. It must:

1. Define the canonical business-scoped account resolver and legacy mapping behavior.
2. Adapt Expense create/reversal and bank/cash validation first, because those are the observed blocker and its funding dependency.
3. Audit and update every financial posting consumer identified above so it cannot select a competing row by code alone.
4. Preserve all posted journals, opening balances, bank fixtures, Migration 025 records, and account IDs.
5. Add tests for canonical selection, legacy-only selection, duplicate scope presence, wrong business, inactive/wrong-role accounts, bank linkage, and fail-closed ambiguity.
6. Re-run the authenticated PostgreSQL browser workflow only after independent acceptance of the correction.

Do not delete ledger rows, change the unique index, rewrite historical journals, or make the Web choose a different account ID merely to bypass the backend error.

## Acceptance requirements for the correction

- Account listing and Expense posting resolve the same account identity.
- Existing `1120`/`1131` bank fixtures remain usable without changing posted opening balances.
- `5100` and `5300` resolve uniquely for `biz_0014`.
- `1110` remains excluded from actual bank/cash funding selection.
- Provider settlement and GST account roles remain canonical and fail closed on ambiguity.
- Legacy owner-scoped workflows remain covered and do not silently acquire a business scope.
- Wrong-business and cross-tenant references fail closed.
- No rejected request creates an Expense, journal, reversal, or balance change.
- Persistence/reload and concurrent mutation tests run against isolated PostgreSQL.

## Final status

Phase 3E.12I cannot be accepted until this shared scope correction is implemented and independently verified. The browser and database environment are ready; the blocker is the application’s inconsistent ledger identity resolution.

