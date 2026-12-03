# Phase 3E.12Y — Independent Bank/Cash Ledger Authority Acceptance

## Final verdict

**BANK/CASH LEDGER AUTHORITY ACCEPTED — MAPPING REMEDIATION STILL REQUIRED**

The source correction is independently accepted for the reviewed boundary. Bank and cash book projection now requires the persisted bank/cash account identity and resolves the exact persisted ledger relationship under business scope. The operational cash ledger `1131` remains outside Migration 025 mapping.

This acceptance does not open the Expense browser gate. The durable `5100`/`5300` Migration 025 mapping remediation remains outstanding.

## Baseline and safety

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- No source or test changes were made during acceptance.
- No database writes, migration execution, mapping backfill, ledger reassignment, financial transaction, staging, commit, push, or deployment occurred.
- The restricted runner’s direct localhost PostgreSQL access remains unavailable; prior approved read-only inspection evidence was limited to the isolated `eazinvoice_test` database.

## Independent source review

The corrected path is `getBookEntries` → `resolveBankBookLedger` → `requireAccount` → `accountLedger`. It now:

- requires `bankAccountId`;
- scopes the bank/cash row by owner and business;
- rejects missing or invalid persisted ledger references;
- requires bank/cash type to match the requested book;
- requires an asset account with debit normal balance; and
- reads journal entries by the exact persisted `ledger_account_id`.

The old account-code fallback to `1120` or `1110` is absent from the corrected projection path. The API forwards the validated workspace business as `companyId`.

## Isolated fixture evidence

Prior approved read-only PostgreSQL inspection of `eazinvoice_test` established:

- bank `bacc_0011` → legacy ledger `acct_0151`, code `1120`, business `biz_0014`;
- cash `bacc_0012` → legacy ledger `acct_0152`, code `1131`, business `biz_0014`;
- opening journal `ob_0012` remains linked to the retained opening-balance fixture; and
- parallel legacy/canonical identities and Migration 025 completion state remain unchanged.

The fixtures were not modified in this acceptance.

## Account decisions

### Bank `1120`

The persisted bank relationship is authoritative for the projection. The code alone is not sufficient to classify the identity across scopes. The account remains a retained operational bank ledger with compatibility semantics requiring separate lineage review; no mapping was inferred or created.

### Cash `1131`

The persisted cash relationship is authoritative. `1131` is dynamically created and business-owned, has no direct canonical Chart of Accounts role in the current chart, and does not require a Migration 025 canonical mapping. Its ledger ID remains unchanged.

## Negative acceptance

The focused source tests pass the following fail-closed checks:

- missing `bankAccountId`;
- absent persisted ledger identity;
- invalid or cross-business identity;
- incompatible bank/cash type;
- non-asset or wrong normal-balance ledger; and
- duplicate-code ambiguity without arbitrary first-match selection.

The resolver, ownership, Expense, accounting-scope, migration, and settlement-banking regressions also passed.

## Regression results

- Focused combined regressions: **29 passed, 0 failed**.
- Lint: **passed**.
- Build and syntax checks: **passed**.
- `git diff --check`: **passed**; existing line-ending warnings only.
- Direct live PostgreSQL execution of the corrected book projection: **not independently executed in this gate** because the available read-only runner could inspect the isolated database but did not provide a supported authenticated book-projection harness without starting a broader application session. No test was represented as passed on that basis.

## Acceptance matrix

| Check | Result |
|---|---|
| Source identity contract | PASS |
| Persisted bank identity | PASS by source and retained fixture evidence |
| Persisted cash identity | PASS by source and retained fixture evidence |
| `1120` classification | PASS for persisted-identity handling; mapping classification remains separate |
| `1131` operational authority | PASS; excluded from Migration 025 mapping |
| Business ownership | PASS |
| Account classification and debit balance | PASS |
| Invalid/cross-business references | PASS |
| No account-code fallback | PASS |
| Historical integrity | PASS by non-mutating acceptance; no records changed |
| Direct PostgreSQL projection execution | LIMITATION — not run in this gate |
| Migration 025 preservation | PASS; unchanged |
| Expense browser readiness | BLOCKED by `5100`/`5300` mapping remediation |

## Remaining mapping blocker

Acceptance of bank/cash identity does not resolve the missing durable mappings for `5100` and `5300`. Those candidates remain subject to the controlled remediation manifest, current fingerprint validation, journal-line lineage checks, and independent post-write verification. `1131` must remain excluded, and `1120` must not be mapped solely by code.

## Required next action

Proceed to a separately authorized isolated mapping-remediation execution only after the exact `5100`/`5300` manifest is approved. Keep `1131` outside Migration 025 and preserve all bank/cash ledger IDs, opening balances, reconciliations, journals, and historical totals.

