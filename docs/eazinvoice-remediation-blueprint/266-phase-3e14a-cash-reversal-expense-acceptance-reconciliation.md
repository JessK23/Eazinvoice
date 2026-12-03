# Phase 3E.14A — Cash Reversal and Expense Acceptance Reconciliation

## Final verdict

**ACCOUNTING BEHAVIOR CORRECT — TEST SEQUENCE CORRECTION AND NEW DELTA AUTHORIZATION REQUIRED**

## Database and repository identity

- Branch: `main`.
- HEAD: `fc5b196942249c61cb953f96f94195718a44b4f3`.
- Staging index: empty.
- Database: `eazinvoice_test`.
- PostgreSQL: 17.11, local server.
- Database user: `eazinvoice_test_runtime`.
- Authoritative state version at reconciliation: `60`.
- Alpha: `biz_0020`, actor `usr_0020`.
- Beta control: `biz_0021`.

No source, configuration, database or Git changes were made in this phase. The temporary read-only diagnostic was removed.

## Current persisted state

Alpha contains the records created during Phase 3E.13Z:

| Collection | Count |
|---|---:|
| Ledger accounts | 25 |
| Expense categories | 2 |
| Bank/cash accounts | 2 |
| Opening balance sets | 1 |
| Expenses | 4 |
| Expense reversals | 1 |
| Financial events | 5 |
| Journals | 6 |
| Journal lines | 13 |
| Bank statement batches / lines / matches | 1 / 1 / 1 |

Beta has no ledger accounts, categories, bank/cash accounts, expenses or journals. Its state remained unchanged.

## Cash account and chronology

The persisted cash account is `bacc_0014`, ledger `acct_0154`, code `1131`.

| Event | Cash effect | Balance |
|---|---:|---:|
| Opening balance | +₹10,000 | ₹10,000 |
| `exp_0010` cash Expense | −₹700 | ₹9,300 |
| `exprev_0004` reversal | +₹700 | ₹10,000 |
| Immediately before `exp_0012` | — | **₹10,000** |
| `exp_0012` | −₹9,500 | **₹500** |

Therefore, the ₹9,500 request was within the authoritative available cash balance. The test expectation of ₹9,300 failed to account for the preceding valid reversal.

## `exp_0012` verification

`exp_0012` is persisted under `biz_0020` and actor `usr_0020` with:

- Amount: ₹9,500 INR.
- Category: `expcat_0002`, Provider Fees.
- Expense ledger: `usr_0020:biz_0020:5300`.
- Funding account: `bacc_0014`, ledger `acct_0154` / code `1131`.
- Status: `recorded`.
- Idempotency key: `reject-cash-3e13z`.
- Financial event: `fev_0016`.
- Journal: `ajrnl_0018`.

The journal is balanced: debit ₹9,500 to ledger `5300` and credit ₹9,500 to cash ledger `1131`. No duplicate posting, orphan lines, cross-business reference or incorrect ledger identity was found.

The final cash ledger balance is ₹500, calculated as ₹10,700 debit less ₹10,200 credit. This confirms that `exp_0012` was financially valid but unexpected by the rejection-only test.

## Reconciliation of completed writes

The 32 accepted logical writes reported in Phase 3E.13Z remain accounted for:

- 4 category/state-transition writes.
- 7 bank/cash/opening writes.
- 12 API financial/reconciliation writes.
- No browser writes.

The failed rejection-only request added effects outside that 32-write count:

- 1 Expense: `exp_0012`.
- 1 financial event: `fev_0016`.
- 1 journal: `ajrnl_0018`.
- 2 journal lines.

No cleanup, reversal or compensating write was performed. `exp_0012` remains preserved.

## Acceptance status

Passed and persisted:

- Category creation, duplicate rejection and state transitions.
- Bank/cash creation and exact operational ledger identities.
- Opening balance and balanced journal.
- Bank and cash Expense posting.
- Cash Expense reversal and balance restoration.
- Idempotency replay.
- Bank reconciliation linkage.
- Balanced journals, category-ledger mapping and business ownership.
- Beta isolation.

Passed without writes:

- The read-only reconciliation itself.
- Focused in-memory regression suite: 15 passed.

Not executed or still open:

- Corrected insufficient-cash rejection.
- Remaining rejection-only checks from Report 264.
- Browser Expense creation and reversal.
- Browser reporting verification.
- Final fresh browser-to-PostgreSQL acceptance.

No accounting defect was identified by this reconciliation.

## Corrected negative test

The negative test must be executed only after a fresh balance calculation. It must use an amount strictly greater than the authoritative cash balance at that moment. The exact amount is intentionally not executed or invented in this phase; it must be selected in the next authorized run after its precondition and postcondition are recorded.

The test must assert zero changes to Expenses, events, journals, journal lines and balances.

## New delta-only manifest

The previous 48-write authorization is exhausted and cannot be reused. The remaining proposed writes are limited to the browser journey:

| Operation | Business / actor | Proposed logical writes |
|---|---|---:|
| Authenticated browser Expense creation using existing category and funding account | `biz_0020` / `usr_0020` | 4 |
| Authenticated browser controlled reversal | `biz_0020` / `usr_0020` | 6 |
| Corrected insufficient-cash rejection and other negative checks | Alpha only | 0 |
| Reporting and persistence verification | Alpha/Beta read-only | 0 |
| **New proposed maximum** | | **10** |

The browser operations must use existing persisted categories and funding accounts. No initialization, ledger creation, fixture provisioning, mapping remediation, cleanup or Beta write is permitted.

## Explicit next authorization required

A new authorization is required for a maximum of 10 additional logical writes in `eazinvoice_test`, restricted to `biz_0020` and `usr_0020`. That authorization must separately specify the corrected insufficient-cash rejection as a zero-write check and must not authorize cleanup or reversal of `exp_0012`.

## Integrity and safety result

- `exp_0012` unchanged during reconciliation.
- Alpha records unchanged during reconciliation.
- Beta unchanged.
- No database writes.
- No source changes.
- No staging, commit, push or deployment.

## Final output

| Item | Result |
|---|---|
| Pre-`exp_0012` cash balance | ₹10,000 |
| `exp_0012` status | Recorded and financially valid |
| `exp_0012` journal | Pass |
| Root cause | Test sequence/expectation error after valid cash reversal |
| Completed logical writes | 32, plus `exp_0012` extra effects outside the manifest |
| Remaining write scenarios | Browser-only journey |
| New proposed write maximum | 10 |
| Database writes | None |
| Commit / push / deployment | Not performed |

