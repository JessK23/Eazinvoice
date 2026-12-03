# Phase 3C.50 — AUTH-ACCOUNTING-MIGRATE-01
## Historical Accounting Authority Migration Design Gate

**Mode:** Read-only migration-design and historical-accounting-safety gate  
**Baseline:** `e82dd9230c511ab8c6667446ab0ff201781e2c16`  
**Branch:** `main`  
**Scope:** Design only. No account migration, chart change, journal rewrite, settlement posting, staging, commit, or push.

## FINAL VERDICT

**READY FOR AUTH-ACCOUNTING-MIGRATE-01A IMPLEMENTATION**

The repository provides enough identity and persistence structure for a narrowly bounded, transactional migration. A separate semantic-identity foundation is not required first: historical journals reference immutable account IDs, while codes are scoped attributes. The migration can therefore preserve historical evidence and add canonical semantic metadata/mappings without rewriting posted journals.

The implementation must fail closed for ambiguous or mixed historical use. “Ready” does not authorize automatic reinterpretation of every existing `1110`, nor any settlement journal.

## BASELINE

- `HEAD == origin/main == e82dd9230c511ab8c6667446ab0ff201781e2c16`
- Branch: `main`
- Staging index: empty
- Report 105: unchanged
- Report 106: unchanged
- Android modification and unrelated/untracked artifacts: untouched

## PERSISTED ACCOUNT MODEL

`eazinvoice_ledger_accounts` contains:

- immutable primary key `id`;
- `owner_user_id` and `company_id` tenant/workspace scope;
- `account_code`, `account_name`, `account_type`, `normal_balance`;
- `system_account`, `status`;
- JSON `record` compatibility payload;
- `created_at` and `updated_at`;
- later semantic presentation fields `account_role` and `balance_sheet_category`.

The account-code uniqueness index is scoped by owner/company. Bank accounts separately persist `business_id`, `ledger_account_id`, `ledger_account_code`, `account_type`, opening balance, status, and reconciliation-related references. Accounting periods and opening-balance sets are separate business-scoped authorities.

## IMMUTABLE ACCOUNT IDENTITY

The accounting schema makes `ledger_accounts.id` the immutable identity:

- ledger entries reference `account_id`;
- journal lines reference `account_id` with a foreign key;
- bank accounts reference `ledger_account_id`;
- historical journals therefore do not depend solely on the displayed account code.

Codes, names, roles, and categories may be normalized only when that does not change the meaning of existing evidence. The migration must preserve account IDs, journal IDs, journal-line IDs, dates, amounts, currencies, period status, and bank/reconciliation identifiers.

## CANONICAL SEMANTIC MODEL

The canonical semantic roles are:

```text
accounts_receivable  -> 1100, asset, debit
payment_clearing     -> 1110, asset, debit
customer_advances    -> 2110, liability, credit
input_cgst           -> 2211, asset, debit
input_sgst           -> 2212, asset, debit
input_igst           -> 2213, asset, debit
output_cgst          -> 2201, liability, credit
output_sgst          -> 2202, liability, credit
output_igst          -> 2203, liability, credit
```

Semantic roles should be represented by existing account-role/presentation fields and/or a canonical shared chart-definition module, not by replacing historical IDs. Numeric codes remain compatibility identifiers; role and account identity are the authority for new posting resolution.

## 1110 CLASSIFICATION

| Legacy state | Classification rule | Result |
|---|---|---|
| A. Clearing-used | Payment, reversal, refund, Customer Advance or PAY-ATOMIC journals use the account and no external-bank mapping contradicts it | **AUTO-MIGRATE** role/name metadata only; preserve ID |
| B. Bank-labelled but clearing-used | Name/type says bank, but journal sources and payment clearing roles show provider receipts | **AUTO-MIGRATE** semantic role; preserve historical label evidence in audit |
| C. Genuine external bank | Linked from a business bank account with bank account type and bank statement activity, without clearing evidence | **COMPATIBILITY MAP**; preserve legacy bank account and create/use separate clearing identity |
| D. Opening balance only | Opening balance exists but no decisive bank/clearing evidence | **MANUAL REVIEW** unless bank mapping and source metadata are conclusive |
| E. Reconciled bank activity | Reconciled statement lines or matches reference the account | **COMPATIBILITY MAP**; never silently convert to clearing |
| F. Mixed clearing and bank | Both provider-clearing journals and genuine bank/reconciliation evidence exist | **MANUAL REVIEW / FAIL CLOSED** |
| G. Unused | No journal, opening-balance, bank, or reconciliation reference | **AUTO-MIGRATE** only if scope/code uniqueness is safe |
| H. Duplicate `1110` | Multiple scoped rows or conflicting identities | **FAIL CLOSED**; no automatic deletion or merge |

The migration must inspect source type, journal lines, account role, bank mappings, statement lines, reconciliation matches, opening balances, and period status. Name alone is never decisive.

## ACTUAL BANK MIGRATION

Where legacy `1110` is conclusively a genuine external bank account, the migration preserves its account ID, bank-account row, opening balance, statement lines, matches, and historical journals. It creates or resolves a separate business-scoped `payment_clearing` account for future provider receipts. Existing history is not moved between accounts.

Where evidence is mixed, the migration stops for manual review. It must never turn a reconciled bank account into clearing or create a second bank mapping for the same account without an explicit compatibility decision.

## 2110 MIGRATION

| State | Result |
|---|---|
| Missing | Create deterministic scoped Customer Advance system account transactionally |
| Canonical 2110 present | **NO-OP**, add/verify semantic role |
| User-created 2110 with compatible liability semantics and receipt evidence | **COMPATIBILITY MAP**; preserve ID, do not duplicate |
| User-created 2110 with incompatible type/normal balance | **MANUAL REVIEW / FAIL CLOSED** |
| Duplicate 2110 candidates | **FAIL CLOSED** |
| Historical Customer Advance journals use another account | Preserve journal/account identity; create a compatibility mapping and require review if future posting authority is ambiguous |

No historical journal is rewritten merely to make PostgreSQL contain a `2110` row.

## 1100 COMPATIBILITY

`1100` is canonical A/R in both paths. A compatible existing account is a no-op plus semantic-role verification. Conflicting type, normal balance, duplicate rows, or journal-linked alternatives require manual review. The migration must not alter Invoice, Credit Note, Allocation, A/R reporting, or historical journal behavior.

## GST COMPATIBILITY

Runtime split GST accounts are canonical for new postings. PostgreSQL generic `2200`/`2210` accounts and historical journals are preserved as legacy identities.

| State | Result |
|---|---|
| Generic GST unused | Compatibility map to canonical split roles; no historical rewrite |
| Split GST already present | **NO-OP** plus role verification |
| Generic and split both present | Preserve both; map future postings to split roles; review conflicting balances |
| Generic GST historically used | Preserve journals and totals; never retroactively split without a separate approved accounting policy |
| Duplicate/colliding split codes | **FAIL CLOSED / MANUAL REVIEW** |

This gate does not select provider-fee GST treatment or post any tax entry.

## SEMANTIC KEY DESIGN

A separate semantic-ID foundation is not required. Stable roles can be stored in the existing `account_role`/`balance_sheet_category` fields and compatibility `record` metadata, with a shared code definition consumed by runtime and PostgreSQL. The eventual implementation must enforce one role per canonical scoped system account and must not use a role to replace the immutable account ID.

## SHARED CHART AUTHORITY

The future implementation should introduce one canonical chart-definition module containing code, semantic role, type, normal balance, category, and lifecycle rules. `accounting-service.js` and `postgres-accounting.js` should consume it. PostgreSQL bootstrap must stop independently redefining a divergent chart and must not use blind `ON CONFLICT` updates to reinterpret journal-linked rows.

## FRESH BUSINESS BOOTSTRAP

New businesses should receive, once and idempotently:

- `1100` A/R;
- `1110` Payment Clearing;
- `2110` Customer Advances;
- split GST accounts `2201`–`2203` and `2211`–`2213`;
- existing governed accounts required by current accounting flows.

Actual bank/cash accounts remain explicit dynamic ledger accounts linked through `ledgerAccountId`. No settlement or gateway-fee account is introduced merely by this migration design.

## EXISTING BUSINESS MIGRATION

The implementation algorithm should be:

1. Acquire a PostgreSQL transaction and tenant/company migration lock.
2. Load the durable migration marker and return the prior result if already completed.
3. Lock the scoped account, bank-account, opening-balance, period, journal, and reconciliation metadata rows needed for classification.
4. Snapshot classification evidence without changing journals.
5. Classify every relevant `1100`, `1110`, `2110`, and GST candidate using source evidence.
6. Apply only deterministic metadata/mapping/bootstrap changes; stop on ambiguity.
7. Verify account-code uniqueness, tenant scope, foreign keys, role constraints, and report invariants.
8. Persist audit details and completion status in the same transaction.
9. Commit and return the durable result.

If any classification is ambiguous, the transaction must roll back all account changes and persist a manual-review result only through a separately designed durable failure/status path.

## MIGRATION MARKER

Use a durable business-scoped marker, for example migration ID `AUTH-ACCOUNTING-MIGRATE-01A`, with:

- business/company identity;
- version;
- `started`, `completed`, `manual_review`, or `failed` status;
- timestamps and attempt count;
- deterministic reason codes;
- pre-classification hash/fingerprint;
- result summary and audit reference.

It must not rely on process memory or the global schema migration table alone.

## MIGRATION AUDIT

Audit evidence must include business ID, migration/version, account IDs inspected, pre-classification, actions, compatibility mappings, accounts created, ambiguity reason codes, actor/process identity, and completion state. It must not include secrets or unnecessary customer data. Historical journal payloads remain untouched.

## TRANSACTION / LOCKING

One business is one authoritative migration transaction. PostgreSQL must lock the business/chart scope, migration marker, relevant ledger accounts, bank mappings, opening-balance metadata, and any rows used to prove classification. Unique indexes and foreign keys remain active. Cross-process startup uses database locking/constraints, not a JavaScript mutex.

## RESTART / IDEMPOTENCY

- Crash before mutation: no-op retry.
- Crash after marker start: transaction rollback or deterministic resume.
- Crash after account creation but before completion: rerun detects the same ID and converges.
- Crash after compatibility mapping: rerun verifies the mapping fingerprint.
- Crash after completion but before response: next call returns the completed result.
- Repeated migration: no duplicate accounts, journals, mappings, or audit outcomes.

## CLOSED PERIODS

The migration may update semantic metadata and compatibility markers without reopening periods or posting backdated journals. Any state requiring historical journal mutation or period reopening is a blocker/manual-review case.

## OPENING BALANCES

Opening balances are classification evidence, not permission to move money. Their journal IDs, details, values, cutover dates, and period relationships remain unchanged. An account with an opening balance and ambiguous semantics requires manual review.

## BANK RECONCILIATION

Reconciled bank transactions and matches constrain classification. A reconciled external bank account cannot silently become clearing. Existing bank-account IDs, ledger mappings, statement lines, match records, statuses, and amounts remain unchanged.

## HISTORICAL JOURNAL GUARANTEES

The implementation must prove:

- journal IDs unchanged;
- journal dates unchanged;
- journal lines unchanged;
- account IDs referenced by historical lines unchanged;
- debit/credit/currency values unchanged;
- period status unchanged;
- posted evidence unchanged;
- only semantic metadata, compatibility mappings, or new missing system-account rows are changed.

Any required historical journal mutation is outside this package and blocks automatic migration.

## REPORTING INVARIANTS

Before/after migration, per business:

- Trial Balance totals identical;
- Balance Sheet totals identical;
- P&L totals identical;
- A/R totals identical;
- Customer Advance totals identical where existing evidence exists;
- historical GST totals identical;
- bank balances and reconciliation history identical.

Labels and semantic classifications may become canonical, but economic totals must not change.

## PAY-ATOMIC COMPATIBILITY

The migration preserves:

```text
Captured Payment
→ Dr 1110 Payment Clearing
→ Cr 2110 Customer Advance
```

No PAY-ATOMIC code change is authorized except a later semantic resolver substitution proven equivalent by acceptance tests.

## REFUND / REVERSAL

Existing refund and reversal journals continue to resolve to the same economic accounts through preserved IDs and compatibility mappings. The migration must not redesign or recompute refund/reversal amounts.

## FAILURE / CLASSIFICATION MATRIX

| Case | Required result |
|---|---|
| Fresh business | AUTO-MIGRATE canonical chart |
| Canonical existing business | NO-OP plus verification |
| Unused legacy 1110 | AUTO-MIGRATE if unambiguous |
| Clearing-used legacy 1110 | AUTO-MIGRATE semantic metadata |
| Genuine-bank 1110 | COMPATIBILITY MAP to preserved bank plus separate clearing |
| Mixed-use 1110 | MANUAL REVIEW / FAIL CLOSED |
| Reconciled 1110 | COMPATIBILITY MAP; never reinterpret |
| Opening-balance 1110 | MANUAL REVIEW unless evidence is conclusive |
| Missing 2110 | AUTO-MIGRATE deterministic account creation |
| Compatible 2110 | NO-OP / COMPATIBILITY MAP |
| Incompatible 2110 | MANUAL REVIEW / FAIL CLOSED |
| Duplicate 2110 | FAIL CLOSED |
| Canonical 1100 | NO-OP |
| Conflicting 1100 | MANUAL REVIEW |
| Generic GST only, unused | COMPATIBILITY MAP |
| Split GST only | NO-OP plus verification |
| Generic plus split GST | COMPATIBILITY MAP; preserve both histories |
| Duplicate GST | FAIL CLOSED |
| Historical generic GST journals | NO-OP on history; map future postings |
| Interrupted migration | Rollback/resume deterministically |
| Repeated migration | NO-OP with same result |
| Concurrent migration | One database-authoritative result |
| Wrong tenant | Reject with zero cross-tenant mutation |
| Restored legacy backup | Reclassify through the same idempotent gate |

## TEST PLAN

The implementation package must include executable tests for:

- fresh bootstrap and PostgreSQL reload;
- legacy clearing-used, bank-used, reconciled, opening-balance, unused, duplicate, and mixed-use `1110`;
- missing, compatible, incompatible, duplicate, and historical alternative `2110`;
- canonical/conflicting `1100`;
- generic/split/duplicate GST compatibility;
- account and journal identity immutability;
- Trial Balance, Balance Sheet, P&L, A/R, Customer Advance, GST, and Banking invariants;
- migration idempotency and interrupted restart;
- concurrent migration;
- wrong-tenant isolation;
- closed-period and opening-balance protection;
- PAY-ATOMIC, refund, reversal, and PostgreSQL reload regressions.

## TESTS

- `npm run lint` — PASS
- `npm run build` — PASS
- `npm run db:verify-state` — PASS; PostgreSQL state round-trip verified
- `npm run db:verify-reports` — PASS; normalized report totals verified
- `git diff --check` — PASS; only the pre-existing Android CRLF warning appeared
- Focused accounting/payment/settlement suite with `--test-isolation=none --test-concurrency=1` — **40/40 tests passed**

The broader default Node runner was not repeated as a product signal because the known Windows `spawn EPERM` behavior requires the serial/no-isolation mode; the accepted serial mode executed successfully.

## SETTLEMENT READINESS CONDITIONS

PAY-SETTLE-01B may be reconsidered only after migration implementation and acceptance prove:

- canonical payment-clearing account resolved for every business;
- actual destination bank/cash ledger resolved explicitly;
- Customer Advance authority resolved;
- GST authority deterministic for future postings;
- no unresolved manual-review migration state;
- historical journals and periods unchanged;
- Trial Balance, Balance Sheet, P&L, A/R, Customer Advance, GST, and Banking invariants stable;
- PAY-ATOMIC and refund/reversal regressions pass.

## ARCHITECTURAL BLOCKERS

No additional prerequisite blocks migration implementation. The migration itself must stop on ambiguous legacy classification, not guess. Settlement accounting, provider-fee treatment, settlement GST, and Banking reconciliation remain downstream packages.

## SELECTED NEXT PACKAGE

**Option A — READY FOR AUTH-ACCOUNTING-MIGRATE-01A IMPLEMENTATION**

The next package should implement only the transaction-safe classification, compatibility mapping, canonical bootstrap, durable marker, audit result, and invariant verification described here.

## EXPECTED IMPLEMENTATION FILES

Expected narrow boundary, subject to implementation discovery:

- a shared canonical accounting chart/semantic-definition module;
- `apps/api/src/accounting-service.js` consumer wiring without economic redesign;
- `apps/api/src/postgres-accounting.js` bootstrap/resolver replacement and compatibility handling;
- `apps/api/src/postgres-financial-sync.js`/state mapping only where required to preserve roles and IDs;
- one forward-only PostgreSQL migration for migration markers/compatibility metadata if existing schema cannot hold them;
- focused migration/accounting/reporting tests;
- one completion report and later independent acceptance report.

No settlement journal, fee/GST posting, Banking, PAY-ATOMIC, Payment, Allocation, Invoice, Credit Note, refund, UI, Android, or Mobile file belongs in this boundary.

## FILES CHANGED

Exactly one new documentation report was created:

`docs/eazinvoice-remediation-blueprint/107-phase-3c50-historical-accounting-authority-migration-design-gate.md`

Reports 105 and 106 were not modified. No production files were changed.

## STAGING / COMMIT / PUSH

Nothing was staged, committed, or pushed.

## REPORT

This document is Report 107. It records the design gate and does not authorize settlement posting.

## FINAL VERDICT

**READY FOR AUTH-ACCOUNTING-MIGRATE-01A IMPLEMENTATION — WITH FAIL-CLOSED HANDLING FOR AMBIGUOUS HISTORICAL ACCOUNT STATES.**
