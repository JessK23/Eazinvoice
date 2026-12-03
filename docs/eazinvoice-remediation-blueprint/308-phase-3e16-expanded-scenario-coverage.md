# Phase 3E.16A — Expanded Scenario-Driven Expense Coverage

## Scope and verdict

This is a source-and-test review only. No PostgreSQL writes, fixture setup, migrations, deployment, staging, commit, or push were performed.

The existing Expense implementation and regression suites cover the defined direct-paid, zero-tax Expense contract and the test-only PostgreSQL write-ceiling integration. The remaining live PostgreSQL/browser execution is still a separate acceptance gate.

**Verdict: BLOCKED — POLICY AND LIVE ACCEPTANCE ITEMS REMAIN UNRESOLVED**

The implementation is ready for a separately authorized acceptance run, but this report does not declare production or end-to-end acceptance.

## Scenario coverage matrix

| # | Scenario | Classification | Evidence / expected accounting result |
|---:|---|---|---|
| 1 | ₹250 bank Expense | Supported; live acceptance pending | Debit mapped Expense ledger, credit selected bank ledger; balanced journal and bank reduction. |
| 2 | Cash Expense | Supported | Same balanced journal with credit to selected cash ledger; cash availability is calculated from posted journals/opening balance. |
| 3 | Cash exceeds available balance | Supported | Rejected before mutation with no Expense, reversal, journal, or financial-event record. |
| 4 | Bank exceeds available balance | Policy decision | Current implementation intentionally applies sufficiency enforcement to cash only. Whether bank overdrafts are permitted is an accounting-policy decision; no new policy was invented. |
| 5 | Reverse posted Expense | Supported; live acceptance pending | Original Expense remains; balanced reversal journal credits/debits the same mapped ledgers and restores funding balance. |
| 6 | Reverse twice | Supported | Existing reversed state/reversal link rejects a second reversal; idempotent replay is separately supported by reversal key. |
| 7 | Edit/delete posted Expense | Supported by immutability boundary | No Expense update/delete API is exposed. Correction is through controlled reversal; category management is separate from posted transactions. |
| 8 | Category selection | Supported | Business-owned active category resolves its persisted default ledger; conflicting or inactive mappings fail closed. |
| 9 | Missing mandatory fields | Supported | Actor, idempotency key, payee, description, positive amount, ISO date, currency, category/ledger and funding account are validated before posting. |
| 10 | Closed period | Supported by shared posting validation | Expense and reversal call `validateAccountingPosting`, which delegates to the accounting-period validator and rejects closed/out-of-period posting. |
| 11 | Double submit/retry | Supported | Same idempotency key and unchanged fingerprint replay without a second posting; changed payload is rejected. |
| 12 | Other-business access | Supported | Business membership/role checks and business-scoped ledger, bank, category, Expense and reporting reads fail closed. |
| 13 | Mid-journal failure | Supported | Local state is restored on posting failure; the PostgreSQL path is transaction-scoped and the write-ceiling guard checks before commit. |
| 14 | Reverse reconciled transaction | Supported | Ordinary Expense reversal rejects a matched/reconciled bank transaction; reconciliation correction remains a separate Banking-authorized path. |
| 15 | Reports after reversal | Supported | Expense summary includes direct Expense amounts and reversal adjustments; posted journal lines remain the financial-statement authority, avoiding duplicate journal counting. |
| 16 | Write ceiling exceeded | Source integration implemented; live verification pending | Test-only guard is restricted to an explicit internal caller, test database/role, and ceiling; it rolls back and rejects before COMMIT. |
| 17 | Wrong database/browser | Guarded at API test boundary; browser verification pending | Test-only write-ceiling integration verifies `_test` database and `eazinvoice_test_runtime`; production configuration is not changed. Local/browser routing still requires controlled runtime verification. |
| 18 | Historical Expense exists | Supported by preservation/idempotency boundaries | Existing records are read from authoritative state; no fixture or acceptance operation may overwrite them, and duplicate requests are rejected/replayed by key. |

## Process-flow mapping

`Expense form → POST /expenses → authorization/business resolution → category-to-ledger resolution → funding-ledger resolution → period validation → idempotency check → cash policy check → Expense state + balanced journal → persistence transaction → reports`

Reversal follows:

`Expense detail → POST /expenses/:id/reverse → business authorization → duplicate/reconciled checks → mandatory reason → period validation → same-ledger reversal journal → immutable original + reversal audit record`

The browser and API do not calculate accounting amounts independently. The backend remains the accounting authority.

## Confirmed implementation boundaries

- `createExpenseLocal` validates authorization, required fields, currency, zero-tax scope, category mapping, funding account, posting period, idempotency, and cash availability before posting.
- `reverseExpenseLocal` requires authorization, idempotency, a meaningful reason, an open posting period, and a non-reconciled original; it preserves the original record.
- Category mappings are business-owned and resolve persisted ledger identities rather than selecting by an ambiguous code.
- Expense reporting includes direct Expense rows and reversal adjustments while treating posted journal lines as the statement authority.
- The real PostgreSQL mutation path now accepts the test-only write-ceiling guard and verifies the target database and runtime role before mutation.

## Outstanding items

1. Bank-overdraft behavior requires an explicit accounting-policy decision. The current cash-only enforcement must not silently be generalized to bank accounts.
2. Live PostgreSQL execution of the accepted Expense/reversal/insufficient-cash scenarios remains outstanding.
3. Authenticated browser execution against PostgreSQL remains outstanding; prior JSON-backed browser runs are not PostgreSQL durability evidence.
4. A live write-ceiling exercise must verify rollback and pre-commit rejection on the real API path.
5. Historical Migration 025 concerns remain separate and are not resolved by this source review.

## Test evidence

The preceding API write-ceiling integration verification passed:

- Focused write-ceiling, fixture and Expense tests: **36 passed**.
- Combined ownership, scope, bank/cash identity, write-ceiling, fixture and Expense regressions: **52 passed**.
- Syntax and `git diff --check`: passed.

No new test changes were necessary for this matrix because the existing Expense and reporting suites already exercise the defined non-policy scenarios, including cash sufficiency, idempotency, reversal protection, category mapping, reporting, tenant isolation and atomic failure handling.

## Readiness

The code is **ready for a separately authorized PostgreSQL acceptance run**, subject to resolving/documenting the bank-funding policy and preserving the existing test-database baseline. It is not production-ready or independently accepted solely on this source-level evidence.

**Database writes:** 0  
**Source changes in this phase:** none  
**Staging/commit/push/deployment:** none
