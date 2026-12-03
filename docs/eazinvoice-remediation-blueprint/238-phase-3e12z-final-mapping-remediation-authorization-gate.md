# Phase 3E.12Z — Final Mapping Manifest and Transactional Remediation Authorization Gate

## Final verdict

**EXACT MAPPING MANIFEST VERIFIED — READY FOR EXPLICIT DATA-WRITE AUTHORIZATION**

The read-only evidence verifies two and only two Migration 025 mapping candidates for `biz_0014`: the preserved legacy `5100` and `5300` accounts. The proposed write set excludes operational bank/cash ledgers `1120` and `1131`, all bank/cash records, the opening journal, and all historical journal lines.

This report authorizes design readiness only. It does **not** authorize execution of SQL writes. A later phase must explicitly authorize the isolated `eazinvoice_test` transaction.

## Baseline and database identity

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- Database: `eazinvoice_test`
- Connection target: local PostgreSQL instance at `localhost:5432`, accessed through approved elevated read-only execution.
- Migration `AUTH-ACCOUNTING-MIGRATE-01A` for `biz_0014`: `completed` with the current chart fingerprint.
- Existing mapping rows for `biz_0014`: **0**.
- No source, database, mapping, journal, staging, commit, push, or deployment changes were made.

## Exact lineage verification

The isolated PostgreSQL inventory independently verified the following active rows:

| Business | Code | Canonical ledger ID | Legacy ledger ID | Type | Normal balance | Role | Proposed action |
|---|---:|---|---|---|---|---|---|
| `biz_0014` | 5100 | `usr_0014:biz_0014:5100` | `acct_0148` | expense | debit | `operating_expense` | Insert one `historical_compatibility` mapping |
| `biz_0014` | 5300 | `usr_0014:biz_0014:5300` | `acct_0150` | expense | debit | `provider_fee_expense` | Insert one `historical_compatibility` mapping |

Both canonical rows and legacy rows have matching account code, account semantics, owner/business scope, active status, and distinct canonical roles. No existing mapping conflicts were found. The current chart fingerprint includes both roles.

## Explicit exclusions

The remediation write set must not include:

- `acct_0151` / `1120`;
- `acct_0152` / `1131`;
- bank `bacc_0011`;
- cash `bacc_0012`;
- opening journal `ob_0012`;
- any ledger-account row;
- any journal or journal-line row;
- any bank, reconciliation, opening-balance, or report row; or
- the Migration 025 status or fingerprint.

`1120` remains an operational/compatibility identity requiring no inferred mapping. `1131` remains an operational cash ledger with no canonical role and is expressly excluded.

## Exact proposed mapping manifest

| Mapping ID | Business ID | Migration ID | Legacy account ID | Canonical role | Mapping status | Reason code |
|---|---|---|---|---|---|---|
| `biz_0014:acct_0148:operating_expense` | `biz_0014` | `biz_0014:AUTH-ACCOUNTING-MIGRATE-01A` | `acct_0148` | `operating_expense` | `historical_compatibility` | `deterministic_authority` |
| `biz_0014:acct_0150:provider_fee_expense` | `biz_0014` | `biz_0014:AUTH-ACCOUNTING-MIGRATE-01A` | `acct_0150` | `provider_fee_expense` | `historical_compatibility` | `deterministic_authority` |

The table’s actual schema supports these rows through the existing foreign key, business scope, and uniqueness key `(business_id, legacy_account_id, canonical_role)`. No approximate ID or code-only match is used.

## Future transactional procedure — not executed

An explicitly authorized execution should:

1. connect only to `eazinvoice_test`;
2. begin a `SERIALIZABLE` transaction;
3. acquire `pg_advisory_xact_lock(hashtext('biz_0014:AUTH-ACCOUNTING-MIGRATE-01A'))`;
4. lock and verify the completed migration row and exact current fingerprint;
5. lock `acct_0148`, `acct_0150`, and their canonical counterparts under the expected business/owner scopes;
6. verify active status, exact type, normal balance, canonical role, and no conflicting lineage;
7. verify the mapping table contains either zero rows or exactly the same proposed rows;
8. insert only the two deterministic mapping rows, failing closed on any conflict;
9. re-read the two rows and assert the expected business, migration ID, legacy IDs, roles, status, and reason codes; and
10. verify all historical invariants before commit.

The operation must not rerun the completed Migration 025 function and must not alter its status or fingerprint. A retry with the same manifest should be idempotent; a mismatch must abort rather than overwrite.

## Historical-integrity baseline and post-write invariants

The current isolated database counts observed during preflight include 198 ledger-account rows, 12 bank-account rows, 0 PostgreSQL ledger transactions, 0 PostgreSQL ledger lines, and 0 mapping rows. The retained state-level opening journal and bank/cash fixtures remain unchanged by this gate.

Before and after an authorized write, verify that:

- mapping count changes only from 0 to 2 for `biz_0014`;
- ledger-account count is unchanged;
- journal and journal-line counts and totals are unchanged;
- bank/cash IDs and `ledgerAccountId` values are unchanged;
- opening journal `ob_0012` is unchanged;
- Migration 025 status and fingerprint are unchanged;
- no mapping exists for `1120` or `1131`; and
- business isolation and accepted resolver behavior remain intact.

Any failed assertion must roll back the entire transaction.

## Live book-projection limitation

The live PostgreSQL book projection was not directly executed in Phase 3E.12Y. This is not a prerequisite for writing the two isolated mapping rows because the proposed operation touches only the mapping table and does not alter operational bank/cash identity. It remains a prerequisite for subsequent Expense browser acceptance and production-readiness conclusions. Mapping execution must not be used to imply that projection acceptance has passed.

## Post-remediation acceptance sequence

After a separately authorized isolated write:

1. independently verify exactly the two mapping rows;
2. verify unchanged ledger, journal, opening-balance, bank/cash, and reporting invariants;
3. re-run shared resolver, ownership, and bank/cash identity acceptance;
4. execute the live PostgreSQL book projection read-only;
5. run focused Expense and accounting regressions; and
6. independently decide whether Expense browser posting may resume.

No Expense posting is authorized by this design gate.

