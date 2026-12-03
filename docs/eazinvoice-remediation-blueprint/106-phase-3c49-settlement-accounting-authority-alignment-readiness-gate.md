# Phase 3C.49 — ACCT-SETTLE-01 / AUTH-ACCOUNTING-ALIGN-01
## Settlement Accounting Authority Alignment Readiness Gate

**Mode:** Read-only architecture and accounting-authority gate  
**Baseline:** `e82dd9230c511ab8c6667446ab0ff201781e2c16`  
**Branch:** `main`  
**Scope:** Accounting authority discovery only. No production implementation, settlement posting, staging, commit, push, or modification of Report 105.

## FINAL VERDICT

**BLOCKED — HISTORICAL ACCOUNT MIGRATION DESIGN REQUIRED**

The repository confirms the intended runtime economics, but it does not yet have one safe PostgreSQL/accounting authority. The conflict is not safely repairable by changing a default name or adding missing accounts: existing businesses may have account rows, journal lines, bank mappings, and historical reports attached to the current identities. Alignment therefore needs an explicit, idempotent, tenant-scoped migration design before implementation.

Settlement accounting remains blocked. Provider settlement evidence remains accepted and ledger-inert.

## BASELINE

- `HEAD`: `e82dd9230c511ab8c6667446ab0ff201781e2c16`
- `origin/main`: `e82dd9230c511ab8c6667446ab0ff201781e2c16`
- Branch: `main`
- Staging index: empty
- Existing Android modification and unrelated/untracked artifacts: left untouched
- Report 105: unchanged and not staged

## ACCOUNTING AUTHORITY INVENTORY

| Surface | Current authority/effect | Finding |
|---|---|---|
| `apps/api/src/accounting-service.js` | Governed runtime chart, roles, journal validation, receipt-first postings, reversals/refunds, credit-note and allocation accounting | Strongest semantic authority for the committed payment/accounting chain |
| `apps/api/src/store.js` | Per-business ledger accounts and bank-account mapping; clearing account reuse; opening-balance and financial workflows | Actual bank/cash/clearing objects are mapped by `ledgerAccountId`, not by the code `1110` alone |
| `apps/api/src/financial-reporting-service.js` | Runtime reports classify account roles, including `bank_clearing`, A/R, GST and customer advances | Consistent with runtime chart; must not be replaced by label-only interpretation |
| `apps/api/src/balance-sheet-service.js` | Runtime balance-sheet classification, including `1110` as `bank_clearing` | Supports clearing-vs-bank distinction |
| `apps/api/src/bank-reconciliation-service.js` | Uses a bank account's explicit `ledgerAccountId`; supports bank, cash and clearing account types | Can support settlement-to-bank movement without making `1110` the actual bank |
| `apps/api/src/postgres-accounting.js` | Separate hard-coded default chart, account bootstrap, normalized book/report queries and derived payment postings | Conflicting authority; not equivalent to runtime semantics |
| `apps/api/src/postgres-state.js` / financial sync | Persists normalized state and counters, including ledger/journal collections | Persistence authority exists, but chart reconciliation rules are not established |
| scripts/tests/bootstrap paths | Several fixtures and PostgreSQL validators define their own account records | Must consume one shared semantic definition or be explicitly compatibility fixtures |

## ACCOUNT CONFLICT MATRIX

| Code/semantic | Runtime accounting | PostgreSQL accounting | Risk | Decision |
|---|---|---|---|---|
| `1100` A/R | Accounts Receivable, asset/debit | Accounts Receivable, asset/debit | Low semantic conflict; identity migration still required | Preserve existing journal-linked identity |
| `1110` | Bank / Payment Clearing, asset/debit, role `bank_clearing` | Bank Account, asset/debit | High: settlement and reporting can move/measure the wrong economic account | Canonical meaning: payment/provider clearing; migrate ambiguous legacy rows manually or by proven evidence |
| `2110` | Customer Advances / Unapplied Receipts, liability/credit | Missing | High: receipt-first Payment/Customer Advance authority cannot be represented | Add only through deterministic tenant-scoped migration/bootstrap |
| `2201/2202/2203` | Output CGST/SGST/IGST | Not in PostgreSQL default chart | Medium/high: tax reports and historical journals can diverge | Preserve runtime GST identities; map PostgreSQL readers to them |
| `2211/2212/2213` | Input CGST/SGST/IGST | Not in PostgreSQL default chart | Medium/high: fee GST and purchase GST could be misclassified | Preserve runtime GST identities; no tax logic change in alignment |
| `2200` / `2210` | Not the governed split runtime accounts | Generic Output/Input GST in PostgreSQL | High: same economic family uses alternate codes | Treat as legacy compatibility only; do not silently relabel historical journals |
| `4100` | Sales Revenue | Sales Revenue | Low | Preserve identity and verify scope |
| `5100` | Operating Expense / purchase-related authority | Purchase / Operating Expense | Medium: candidate gateway-fee account is not yet a dedicated governed decision | Do not post settlement fees yet |

## 1110 AUTHORITY

The committed runtime behavior proves that `1110` is a payment/provider clearing account:

```text
Provider/customer receipt:
  Dr 1110 Bank / Payment Clearing
  Cr 2110 Customer Advances / Unapplied Customer Receipts
```

Runtime receipt, allocation, reversal and refund paths repeatedly use the `bank_clearing` role and account code `1110`. Financial reporting reconciliation checks also compare captured and reversed payment flows against the `bank_clearing` role. This is stronger evidence than the display label alone.

The PostgreSQL path is incompatible: its default chart names `1110` **Bank Account**, its derived invoice-payment path debits `1110` directly against A/R, and cash/bank reporting includes it as a bank balance. That path must not be allowed to redefine the meaning of existing runtime journals.

**Canonical meaning:** `1110` is provider/payment clearing, not the merchant's actual external bank account.

## ACTUAL BANK AUTHORITY

Actual bank/cash accounts are represented by business-specific bank-account records mapped to explicit ledger accounts. In the runtime path:

- `accountType: "bank"` creates a dynamic bank ledger account, normally in the `112x` family;
- `accountType: "cash"` uses a dynamic cash ledger account, normally in the `113x` family;
- `accountType: "clearing"` resolves to the governed `1110` account;
- Banking stores `ledgerAccountId` and derives reconciliation scope from that identity.

Therefore an actual bank balance does not need `1110` to mean “Bank Account.” Settlement can later debit the selected actual bank ledger account and credit `1110`, but only after the alignment migration has preserved existing account IDs and mappings.

## 2110 / CUSTOMER ADVANCE

Runtime authority is explicit:

- receipt-first Payment/PAY-ATOMIC credits `2110`;
- allocation debits `2110` and credits A/R;
- allocation reversal restores `2110`;
- refund/reversal paths reduce Customer Advance and credit clearing where applicable;
- derived unapplied capacity is tied to the same receipt/allocation/reversal/refund story.

PostgreSQL's default chart omits `2110`, so a normalized PostgreSQL accounting reader cannot currently represent the committed receipt-first chain without falling back to a different economic interpretation. The correction must add the governed semantic account for businesses that lack it, but must first detect existing account rows, duplicate codes, journal links and user-created collisions.

## A/R AUTHORITY

`1100` is consistently the runtime Accounts Receivable authority and is used by invoice posting and Customer Advance allocation. The credit-adjusted outstanding authority established in the preceding phases remains upstream of allocation capacity. No additional A/R redesign is authorized by this gate.

The PostgreSQL path agrees on the code `1100`, but normalization must preserve account identity and historical journal references rather than treating an account code/name replacement as a safe migration.

## GST AUTHORITY

Runtime accounting has governed split accounts:

```text
2201 Output CGST     2202 Output SGST     2203 Output IGST
2211 Input CGST      2212 Input SGST      2213 Input IGST
```

The PostgreSQL default chart instead defines generic `2200 Output GST / Tax Payable` and `2210 Input GST / Tax Credit`. This is a real authority conflict, but this gate must not alter tax posting logic. The alignment implementation must define compatibility and reporting mappings first. Provider-fee GST must not be posted until the tax-document/recoverability policy and the canonical input-GST destination are explicitly approved.

No dedicated governed gateway-fee expense account was established by this sweep. `5100` exists as an operating/purchase expense authority, but settlement must not silently choose it as a new provider-fee policy.

## BANKING COMPATIBILITY

The runtime Banking model is structurally compatible with the intended settlement architecture because it distinguishes `bank`, `cash`, and `clearing` accounts and uses `ledgerAccountId` for statement/reconciliation scope. No Banking redesign is required at this gate.

The risk is the PostgreSQL accounting path: if it continues to report `1110` as an actual bank account, a future settlement journal or bank reconciliation can double-count the provider clearing movement. Existing bank-account rows and reconciliation references must be preserved during migration.

## PAYMENT COMPATIBILITY

The committed payment chain must remain unchanged:

```text
Provider capture
→ PAY-ATOMIC
→ Dr 1110 Payment Clearing
→ Cr 2110 Customer Advance
→ allocation
→ Dr 2110
→ Cr 1100 A/R
```

The alignment package must not redesign Payment, Allocation, Customer Advance, PAY-ATOMIC, or settlement evidence. It should only make all persistence/reporting paths interpret the same existing chain.

## REFUND / REVERSAL COMPATIBILITY

Runtime reversal/refund journals use `1110` and `2110` according to the payment and advance lifecycle. Historical journals must retain their original account IDs and economic meaning. A migration must not “fix” old rows by rewriting posted lines; ambiguous historical mappings require manual review or an explicit compatibility record.

## REPORTING COMPATIBILITY

Runtime Balance Sheet, financial reporting and reconciliation classify `1110` by the `bank_clearing` role and classify `2110` as a current liability. PostgreSQL reporting currently derives account-type summaries from its divergent chart. Alignment must make reports consume canonical account identity/role and must prove that correcting labels/defaults does not materially alter existing financial statements.

## BOOTSTRAP / MIGRATION

The PostgreSQL `ensureDefaultAccounts` path currently uses deterministic IDs derived from owner/company/code and performs `ON CONFLICT (id) DO UPDATE` on name/type/normal balance. That is idempotent for a clean chart but unsafe as a universal migration because it can reinterpret an existing `1110` row without examining journals, bank mappings, or legacy semantics.

Required migration design:

1. Lock the tenant/company chart and inspect account IDs, codes, roles, journal lines, bank-account mappings, opening balances and closed periods.
2. Preserve journal-linked account IDs; never rewrite historical journal lines destructively.
3. For a runtime-clearing `1110`, retain the identity and add canonical role metadata.
4. For a legacy `1110` that genuinely represents an actual bank account, preserve the historical account and create/map a separate canonical clearing account using a deterministic non-colliding identity; future postings must use the clearing account.
5. Add `2110` only when absent; if multiple Customer Advance candidates exist, fail closed for review.
6. Preserve generic PostgreSQL GST accounts as legacy identities where journals use them; map future/runtime semantics explicitly rather than relabeling history.
7. Reject user-created code collisions and closed-period reinterpretations.
8. Make the migration rerunnable with a durable version/marker and deterministic outcome.

This is why a historical migration design is required before the implementation package can be authorized.

## HISTORICAL JOURNAL SAFETY

The main unresolved cases are:

- existing `1110` journal lines whose business meaning is unknown;
- existing `1110` bank-account mappings;
- missing or duplicate `2110` rows;
- generic `2200`/`2210` journals alongside split GST history;
- opening balances and closed accounting periods referencing any of those rows.

Changing names or default definitions alone would make old evidence appear to mean something different. The safe rule is identity preservation plus explicit compatibility/migration metadata; ambiguous cases must stop rather than be auto-rewritten.

## IDEMPOTENCY

Alignment must be rerunnable per tenant/company. It needs deterministic account identity, unique scoped code/role constraints where safe, a migration version/status record, and no duplicate `2110` creation on restart. A second run must either return the same completed result or the same manual-review requirement.

## CONCURRENCY

The alignment operation is authoritative financial state and cannot rely on a JavaScript mutex. PostgreSQL implementation must lock the tenant/company chart and relevant account rows, serialize bootstrap/migration, and use transactional uniqueness/constraints. Interrupted migrations must roll back or resume from durable phase markers. No settlement journal may run against a chart while alignment is unresolved.

## FAILURE MATRIX

| Scenario | Safe result required |
|---|---|
| Fresh business | Create canonical chart once, including `1110` clearing and `2110` advance |
| Existing runtime-only business | Add missing normalized representations without changing runtime economics |
| Existing PostgreSQL business | Inspect before updating; preserve account/journal identities |
| Existing `1110` clearing | Retain identity and mark canonical role |
| Existing `1110` actual bank | Preserve history; create/map separate clearing authority; manual review if ambiguous |
| Missing `2110` | Add deterministic Customer Advance account transactionally |
| Duplicate Customer Advance accounts | Fail closed/manual review |
| User-created `2110` collision | Do not silently overwrite; manual review or explicit compatibility mapping |
| Historical 1110/2110 journals | Preserve IDs and posted meaning |
| Divergent GST accounts | Preserve history; map future semantics explicitly |
| Restored legacy state | Run the same idempotent detection/migration, not blind bootstrap |
| Repeated migration | No duplicate accounts or journals; same result |
| Interrupted migration | Transaction rollback or durable resume; no partial authority |
| Concurrent startup | PostgreSQL lock/unique constraint; one winner, no duplicate chart |
| Wrong tenant | Reject before mutation and verify no cross-tenant rows changed |
| Closed accounting period | Do not rewrite posted history; require approved migration policy/manual review |
| Existing bank reconciliation | Preserve bank `ledgerAccountId` and match history; do not redesign matches |

## TEST PLAN

The implementation-selection package must provide executable coverage for:

- canonical account definitions and semantic roles;
- fresh business bootstrap;
- PostgreSQL reload and normalized chart parity;
- receipt-first PAY-ATOMIC posting and Customer Advance allocation;
- Credit Note, refund and reversal compatibility;
- Trial Balance, Balance Sheet, P&L and GST reports;
- actual bank versus clearing Banking isolation;
- migration idempotency and restart/interruption behavior;
- duplicate/collision/manual-review paths;
- tenant isolation and concurrent startup;
- historical journal identity preservation;
- closed-period protection.

## TESTS

Verification executed against the baseline:

- `npm run lint` — PASS
- `npm run build` — PASS
- `npm run db:verify-state` — PASS; PostgreSQL state round-trip verified
- `npm run db:verify-reports` — PASS; report totals matched normalized data
- `git diff --check` — PASS; only the pre-existing Android CRLF warning was emitted
- Default `npm test` — environment failure: all 45 files hit Windows `spawn EPERM` before product tests executed
- Serial isolation-safe rerun using `node --test --test-isolation=none --test-concurrency=1` — **45/45 test files PASS**

The test-runner issue is environmental and does not change the architectural blocker.

## ARCHITECTURAL BLOCKERS

1. PostgreSQL and runtime disagree on the meaning of `1110`.
2. PostgreSQL omits the committed `2110` Customer Advance authority.
3. PostgreSQL generic GST accounts diverge from governed runtime GST identities.
4. Existing account IDs, journal lines, bank mappings, opening balances and closed periods may already encode the legacy meanings.
5. The current PostgreSQL bootstrap update-by-deterministic-ID is not sufficient as a safe historical migration.

## SELECTED NEXT PACKAGE

**Option B — BLOCKED — HISTORICAL ACCOUNT MIGRATION DESIGN REQUIRED**

The next package should be a narrowly scoped migration/compatibility design and implementation boundary for accounting authority alignment. It must not begin settlement posting. GST normalization may be included only as identity/compatibility mapping; tax posting policy remains later work.

## PAY-SETTLE-01B READINESS

**Not ready.** Successful completion and independent acceptance of the historical account migration/alignment package would unblock a fresh PAY-SETTLE-01B readiness review. It does not automatically authorize settlement journals, provider fee posting, GST posting, payout matching, or Banking changes.

## ALLOWED IMPLEMENTATION BOUNDARY

The future alignment package may change only the accounting authority definition/bootstrap/migration surfaces, PostgreSQL account compatibility mapping, and focused accounting/report verification required to prove identity preservation. Exact files must be selected after the migration design is accepted.

## FORBIDDEN SCOPE

Do not implement settlement journals, provider fees, settlement GST, bank reconciliation, payout matching, PAY-ATOMIC, Payment, Allocation, Customer Advance, Invoice/A/R, Credit Note, refund, QR/UPI, notifications, Android, Mobile, Expense, Quotation, Eazy, tiers, or any UI collection flow.

## FILES CHANGED

Exactly one new documentation report was created:

`docs/eazinvoice-remediation-blueprint/106-phase-3c49-settlement-accounting-authority-alignment-readiness-gate.md`

No production source, test, migration, Report 105, Android file, or unrelated artifact was changed by this gate.

## STAGING / COMMIT / PUSH

Nothing was staged, committed, or pushed.

## REPORT

This document is Report 106. Report 105 remains unchanged and uncommitted.

## FINAL VERDICT

**BLOCKED — HISTORICAL ACCOUNT MIGRATION DESIGN REQUIRED BEFORE ACCT-SETTLE-01A IMPLEMENTATION OR PAY-SETTLE-01B.**
