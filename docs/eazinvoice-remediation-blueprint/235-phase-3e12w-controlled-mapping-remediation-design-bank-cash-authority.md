# Phase 3E.12W — Controlled Mapping Remediation Design and Bank/Cash Ledger Authority

## Verdict

**BANK/CASH AUTHORITY CLARIFICATION REQUIRED — NO MAPPING EXECUTION**

The design gate confirms that `1131` must remain outside Migration 025 mapping and that `5100`/`5300` are the only currently viable system-account mapping candidates. However, the bank/cash identity contract is not yet sufficiently uniform to authorize a data correction: operational workflows use the persisted `BankAccount.ledgerAccountId`, while at least one PostgreSQL book-read path selects by account code (`1120`/`1110`).

No database, source, journal, mapping, staging, commit, push, or deployment changes were made.

## Evidence reviewed

- `apps/api/src/accounting-chart.js`
- `apps/api/src/store.js`
- `apps/api/src/ledger-authority.js`
- `apps/api/src/bank-reconciliation-service.js`
- `apps/api/src/postgres-accounting.js`
- Migration 025 schema and transaction path
- Reports 228–234
- Focused Expense, authority-migration, scope-delegation, and settlement-banking tests

The focused review passed **22/22** tests.

## Account decisions

### `5100` — Operating Expense

`5100` is a canonical system account with role `operating_expense`, type `expense`, and debit normal balance. The preserved `acct_0148` identity and canonical business identity `usr_0014:biz_0014:5100` are a valid controlled-mapping candidate, subject to final PostgreSQL lineage checks and deterministic mapping status.

### `5300` — Provider Fee Expense

`5300` is a canonical system account with role `provider_fee_expense`, type `expense`, and debit normal balance. The preserved `acct_0150` identity and canonical business identity `usr_0014:biz_0014:5300` are a valid controlled-mapping candidate, subject to settlement and journal-line lineage checks.

### `1120` and `1131` — Operational Bank/Cash Ledgers

The state implementation creates operational ledger identities dynamically. Bank and cash records persist the exact `ledgerAccountId`, and reconciliation and Expense posting use that identity together with business scope. Cash codes are generated as `113${existingCount}` and bank codes as `112${existingCount}`.

Therefore:

- `acct_0152` / `1131` is a valid operational cash ledger and must not be mapped to a canonical system role that does not exist.
- `acct_0151` / `1120` cannot be mapped solely because `1120` appears in the legacy compatibility chart; it may be an operational bank ledger linked to `bacc_0011`.
- Bank/cash mapping, if ever required, must be a separate identity relationship keyed by business and `BankAccount.ledgerAccountId`, not a blanket code-to-role Migration 025 mapping.

## Confirmed authority split

The following paths are correctly identity-based in the reviewed source:

- bank-account creation persists `ledgerAccountId`;
- bank reconciliation reads the selected account’s `ledgerAccountId`;
- Expense posting resolves the selected bank/cash ledger by exact identity and business;
- provider-settlement destination validation uses the exact destination ledger; and
- cross-business ledger identities fail closed.

The remaining inconsistency is in PostgreSQL book projection, where `getBookEntries()` chooses `1120` for cash and `1110` for bank by account code. This is not safe as a universal operational-ledger identity when bank/cash accounts can be dynamically created with those codes. It must be clarified or corrected before the mapping operation is treated as complete.

## Proposed narrow remediation boundary

The safe sequence is:

1. Keep `1131` out of Migration 025 mapping permanently unless a new canonical role is explicitly approved.
2. Hold `1120` outside blanket mapping until its system-compatibility versus operational-bank classification is proven.
3. Prepare a controlled `5100` mapping for `acct_0148` to `operating_expense`.
4. Prepare a controlled `5300` mapping for `acct_0150` to `provider_fee_expense`.
5. Verify owner/company scope, account shape, all journal references, and current fingerprint immediately before any write.
6. Use the existing advisory-lock transaction and deterministic uniqueness key.
7. Preserve all historical account IDs and leave conflicts in `manual_review`.
8. Independently verify mappings, reports, bank/cash links, opening balances, and tenant isolation after execution.

The existing completed-migration replay path must not be bypassed or altered implicitly. Any write operation requires a separately approved remediation executor or source correction that preserves Migration 025 completion semantics.

## Stop conditions

Do not execute mapping data remediation while:

- the code-based PostgreSQL bank/cash book lookup remains unresolved for operational ledgers;
- `1120` cannot be classified from its persisted bank lineage;
- a candidate has multiple roles or conflicting journal lineage;
- a write would require changing posted journal IDs or bank-account links; or
- the current fingerprint, RLS scope, or migration ownership cannot be verified.

## Next action

Resolve the PostgreSQL bank/cash book identity inconsistency in a narrowly scoped source/design correction, or explicitly document and independently accept a contract that all operational bank/cash reads use persisted `ledgerAccountId`. Only then should the isolated `5100`/`5300` mapping operation be separately authorized. Expense browser posting remains blocked.

