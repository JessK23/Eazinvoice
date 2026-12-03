# Phase 3E.12V — Independent Mapping Manifest and Remediation Procedure Review

## Verdict

**MANIFEST ACCEPTED WITH 1131 EXCLUDED — CONTROLLED REMEDIATION DESIGN REQUIRED**

The independent review confirms that the mapping problem is narrower than “map every account code.” `5100` and `5300` are system chart accounts with identifiable canonical roles and remain mapping candidates, subject to final lineage verification. `1131` is not a missing default Chart of Accounts entry: it is a dynamically created, business-owned cash ledger attached to a specific cash account. It must not be forced into a one-to-one Migration 025 mapping.

`1120` also requires care. It is represented as a legacy cash-compatibility code, but bank ledgers are dynamically created and linked to individual bank accounts. A mapping for `1120` is therefore not authorized merely from code equality; it requires confirmation that the row is a system compatibility account rather than an operational bank ledger.

No database, source, journal, bank-account, or mapping data was changed.

## Evidence reviewed

- `database/migrations/025_accounting_authority_alignment.sql`
- `apps/api/src/postgres-accounting.js`
- `apps/api/src/accounting-chart.js`
- `apps/api/src/ledger-authority.js`
- `apps/api/src/store.js` bank-ledger creation and Expense resolution paths
- Reports 228–233
- Read-only isolated `eazinvoice_test` evidence from the preceding acceptance and preflight gates

The source confirms that `createBankLedgerAccount()` creates operational ledgers dynamically: cash accounts use `113${existingCount}` and bank accounts use `112${existingCount}`. Those accounts are then referenced by the individual `BankAccount.ledgerAccountId`. This is materially different from a single default system Chart of Accounts identity.

## Independently reviewed manifest

| Candidate | Legacy identity | Canonical role | Decision | Reason |
|---|---|---|---|---|
| 5100 | `acct_0148` | `operating_expense` | Candidate for controlled mapping | System expense account; role and debit/expense semantics are defined by the canonical chart. Final write requires journal/lifecycle evidence. |
| 5300 | `acct_0150` | `provider_fee_expense` | Candidate for controlled mapping | System provider-fee account; role and debit/expense semantics are defined by the canonical chart. Final write requires settlement/journal evidence. |
| 1120 | `acct_0151` | `legacy_cash_compatibility` only if proven | Hold for lineage classification | The code is in the compatibility chart, but the account is also linked to an operational bank fixture. Do not map until system-compatibility versus operational-bank identity is proven. |
| 1131 | `acct_0152` | None in current canonical chart | **Exclude from mapping; manual architectural review** | Dynamically created cash ledger with a direct `BankAccount.ledgerAccountId` relationship. No canonical `1131` role exists. |

Canonical request identities previously observed for the reviewed business include `usr_0014:biz_0014:5100`, `usr_0014:biz_0014:5300`, `usr_0014:biz_0014:1120`, and `usr_0014:biz_0014:1131`; the accepted state resolver maps reviewed requests to the preserved legacy IDs. That compatibility behavior must remain separate from durable Migration 025 mapping decisions.

## Why `1131` must remain unmapped

The operational cash ledger is selected through the bank/cash account’s persisted `ledgerAccountId`, not through a canonical system-role lookup. Mapping it to a default Chart of Accounts role would conflate a business-specific cash ledger with a system account and could redirect future Expense, opening-balance, or cash-book behavior.

The safe treatment is:

- preserve `acct_0152` and its cash-account relationship;
- keep its existing journal and opening-balance references unchanged;
- resolve it by authorized business and `BankAccount.ledgerAccountId`; and
- require a separate accounting-design decision if the product wants cash ledgers represented in the durable authority-mapping table.

## Required controlled procedure for mapping candidates

Before writing `5100` or `5300` mappings, the executor must:

1. acquire the existing business/version advisory lock;
2. verify the completed Migration 025 row and current fingerprint;
3. lock and inspect the exact legacy and canonical rows;
4. verify account role, type, normal balance, lifecycle, owner/company scope, journal usage, and absence of conflicting roles;
5. verify that all historical journal lines retain their original account IDs;
6. insert deterministic mapping rows using the existing uniqueness key and an explicit status/reason code;
7. leave any failed or ambiguous candidate in `manual_review`; and
8. re-read mappings, journals, balances, bank links, opening balances, and tenant visibility before commit.

The existing completed-fingerprint early return must not be bypassed by silently rerunning Migration 025. A separately approved remediation operation must preserve migration history, use the same transaction boundary, and be idempotent.

## Rollback and stop conditions

Rollback is transaction rollback before commit. No rollback may delete ledger rows, rewrite posted journal account IDs, detach bank accounts, or alter opening-balance history. After commit, any correction requires a separately audited successor operation.

Stop without writing if:

- `5100` or `5300` has multiple plausible canonical roles;
- `1120` cannot be classified as system compatibility versus operational bank identity;
- `1131` is proposed for a canonical mapping without a new approved chart role;
- fingerprint, owner/company scope, RLS, or lineage checks fail; or
- post-write totals or stable account IDs cannot be verified.

## Next action

Authorize only a narrowly scoped isolated-database remediation for the independently verified `5100` and `5300` candidates, subject to an exact SQL/data manifest and a separate execution acceptance. Keep `1120` pending lineage classification and keep `1131` out of Migration 025 mapping. Expense browser posting remains blocked until the approved mapping candidates are durably verified and the operational cash-ledger contract is explicitly accepted.

