# Phase 3C.73 — Accounting Architecture Roadmap Continuation

## Mode

Read-only architecture review. No production code, database, PostgreSQL configuration, authentication rule, Windows service, Codex sandbox setting, staging, commit, push, deployment, or test execution was performed.

## Baseline

```text
branch       main
HEAD         c03dab38f030e61a112ff16c105855ba840a0f3a
origin/main  c03dab38f030e61a112ff16c105855ba840a0f3a
```

The working tree already contains unrelated Android and untracked artifacts. They were preserved and are outside this report. This report is the only requested artifact added by Phase 3C.73.

## Completed authorities

The accepted code-level accounting authorities are:

- Invoice/A/R outstanding, credit-note effects, Payment, Payment Allocation, Customer Advance, and PAY-ATOMIC completion.
- Provider settlement payout identity, provider evidence, merchant/provider/tenant linkage, duplicate payout protection, Provider Clearing `1110`, actual-bank destination validation, and provider-fee authority `5300`.
- Provider tax-document identity, settlement linkage, component conservation, taxable-fee allocation, correction lineage, and canonical Input GST accounts `2211`, `2212`, and `2213`.
- Atomic provider-settlement posting with durable financial-event idempotency, clearing-availability checks, refund/reversal reduction lineage, Migration 025/chart authority, and immutable posted journals.
- Banking statement import, posted internal-bank projection, provider-settlement Banking linkage, explicit match/unmatch, tenant and bank-account scoping, and reconciliation summaries.
- Vendor bills, vendor payments, vendor credits, A/P control/subledger reporting, payables ageing, Input GST on purchases, and configured TDS payable reporting.
- Reporting authority separation: Reports projects from accounting and operational authorities; it is not a ledger or mutation authority.

The accepted provider-settlement journal remains:

```text
Dr Actual Bank       net payout
Dr 5300              provider fee
Dr Input GST         verified GST components, when eligible
Cr 1110              gross provider settlement
```

## Current accounting status

| Area | Status | Evidence and boundary |
|---|---|---|
| Banking reconciliation | Implemented and independently accepted at code level | Report 149 accepts the posted provider-settlement projection and explicit match/unmatch behavior. Live PostgreSQL persistence/reload and multi-process races remain unverified. |
| Provider settlement lifecycle | Implemented for the supported posting class | Identity, evidence, clearing consumption, fee/GST posting, idempotency, refund/reversal reductions, and immutable journals are present. |
| Customer advances | Implemented and accepted | Receipt-first posting, allocation, reversal/refund reduction, ownership, and idempotency are covered by the existing accounting and payment tests. |
| Accounts receivable | Implemented and accepted | Canonical outstanding calculation, credit-note effects, payment capacity, allocation, and reversal boundaries are established. |
| Accounts payable | Implemented in the current backend/reporting authority | Vendor bills, vendor payments, vendor credits, A/P control reconciliation, ageing, and configured TDS reporting exist. The broader Purchases/Expense surface roadmap remains separate. |
| Input GST | Implemented and accepted for the supported provider-settlement and purchase classes | Canonical accounts, explicit evidence, conservation, taxable-fee linkage, and fail-closed eligibility are covered. |
| Reporting | Implemented as a projection authority | Runtime/PostgreSQL reporting contracts, financial summaries, GST, A/R, A/P, and Banking reporting are separated from mutation authorities. Live PostgreSQL projection verification remains open. |
| Accounting corrections and reversals | Partially implemented | Payment, allocation, vendor-credit, refund, and year-end reversal paths exist. A posted provider-settlement correction/replacement authority does not. |

## Remaining gaps

The current provider-tax flow permits a correction document to supersede prior evidence, but final eligibility deliberately blocks while a predecessor or successor lineage is unresolved. There is no accepted accounting authority that can safely:

1. identify an already-posted provider settlement affected by an authoritative correction;
2. preserve the original posted journal as immutable history;
3. create exactly one balanced reversal/replacement effect;
4. reverse and re-consume GST component-economic identities exactly once;
5. preserve clearing, bank, fee, and reporting conservation; and
6. converge under retry and the existing PostgreSQL mutation boundary.

The following remain deliberately unimplemented or deferred:

- Provider-settlement tax correction/reversal/replacement journals.
- Provider-settlement TDS/withholding authority.
- Nonzero provider adjustments, reserves, rebates, chargebacks, and dispute accounting.
- FX and currency-conversion settlement accounting.
- General-purpose posted-journal editing; posted journals must remain immutable.
- Direct Expense and Quotation product surfaces, which belong to the broader Purchases/Sales roadmap rather than this accounting package.
- Production deployment verification and live provider evidence verification.
- Live PostgreSQL persistence/reload, test-role isolation, and multi-process concurrency verification.

## Dependency analysis

The previously selected `PAY-SETTLE-BANK-01` dependency is now closed at the code-acceptance boundary. Reopening it would not address the remaining accounting gap.

The next safe dependency is correction authority because:

- provider-tax correction lineage already exists but intentionally stops before ledger mutation;
- posted journals and financial events already provide the immutability/idempotency foundation;
- Banking now consumes the authoritative posted actual-bank line and must remain projection-only;
- correction, TDS, adjustment, and FX semantics must not be conflated; and
- later reporting and deployment verification depend on a deterministic correction lineage.

Before implementation, the accounting policy must explicitly authorize the supported correction class, including same-period versus closed-period behavior, whether the replacement preserves or changes net payout, GST consumption treatment, and reconciliation behavior when the actual-bank amount changes. Without those decisions, the implementation would invent accounting semantics.

## Recommended next package

### `PAY-SETTLE-CORR-01` — Provider Settlement Tax Correction and Replacement Authority

Implement one narrow correction class: an authoritative provider tax-document correction that supersedes the evidence used by an already-posted provider settlement. The package must use the existing accounting mutation and persistence authorities and must never edit the original journal.

This package should follow a short policy/readiness gate for correction-period and replacement economics. It should not absorb TDS, generic adjustments, chargebacks, or FX.

## Implementation scope

- Resolve the posted settlement and its final authoritative tax-document lineage inside the existing transaction boundary.
- Create an immutable correction/reversal financial event and balanced replacement journal with deterministic idempotency identity.
- Preserve the original journal, original financial event, provider settlement identity, and correction lineage as historical records.
- Reverse or supersede prior GST component consumption exactly once and record the replacement component-economic identities.
- Keep business, provider, merchant account, currency, settlement, fee, taxable-fee, and clearing conservation checks explicit.
- Ensure the replacement cannot be posted until canonical account authority and current Migration 025/chart authority pass.
- Rebuild Reporting and Banking projections from the resulting authoritative journal lineage; do not add a second Banking mutation path.
- Fail closed on ambiguous successors, cross-business corrections, duplicate retries, closed-period policy violations, unsupported amount changes, and missing evidence.

## Expected files

Likely implementation and regression surfaces are:

- `apps/api/src/store.js` — correction lineage, settlement transition, and authoritative mutation orchestration.
- `apps/api/src/accounting-service.js` — immutable reversal/replacement journal and financial-event authority.
- `apps/api/src/financial-reporting-service.js` and/or `apps/api/src/balance-sheet-service.js` — only if correction lineage requires explicit reporting treatment.
- `apps/api/src/postgres-accounting.js` and `apps/api/src/postgres-financial-sync.js` — only if the existing persisted record shape cannot carry the correction metadata.
- `tests/provider-settlement-accounting.test.js` — journal economics, conservation, idempotency, and fail-closed cases.
- `tests/provider-tax-document.test.js` — successor lineage and component-consumption cases.
- A focused `tests/provider-settlement-correction.test.js` if the existing files become overloaded.
- Existing Banking and reporting tests for projection immutability and correction visibility.

No migration should be assumed or added until a persistence-shape review proves it necessary.

## Exclusions

- No change to the accepted PAY-SETTLE-BANK-01 projection or match/unmatch authority.
- No changes to Payment, Allocation, Customer Advance, A/R, A/P, `1110`, `5300`, `2211`, `2212`, `2213`, or Migration 025 semantics except required correction lineage integration.
- No TDS/withholding, nonzero adjustments, reserves, rebates, chargebacks, disputes, FX, or automatic provider reconciliation.
- No posted-journal mutation or deletion.
- No database migration, production PostgreSQL test, authentication/ACL change, Windows service change, Render deployment, Android change, commit, or push as part of this review.

## Acceptance criteria for the future implementation

- Original posted settlement journals and financial events remain byte-for-byte immutable in logical content.
- Exactly one valid correction successor is accepted per correction lineage; replay is idempotent and conflicting replay fails closed.
- Reversal/replacement journals are balanced, tenant-owned, canonical-account validated, and transactionally atomic.
- Original GST claims are not reusable after correction; replacement claims are consumed once and only once.
- Clearing, actual-bank, fee, GST, and settlement totals reconcile under the explicitly approved correction economics.
- Same-business/provider/merchant/currency and settlement linkage are enforced.
- Unsupported closed-period, amount-changing, TDS, adjustment, and FX cases remain blocked until separately authorized.
- Banking exposes only the resulting authoritative posted actual-bank line; matching/unmatching changes reconciliation state only.
- Reports and balance-sheet controls reflect the correction without becoming mutation authorities.
- State reconstruction, retry, persistence, and relevant multi-process transaction tests pass against the isolated test database when operational verification is authorized.
- Focused tests, accounting/payment/settlement/Banking/reporting regressions, lint, build, and `git diff --check` pass.

## Regression requirements

Preserve and rerun the existing coverage for:

- provider settlement zero-tax and verified Input GST posting;
- provider-tax identity, conservation, correction lineage, and duplicate protection;
- payment/allocation/customer-advance/A/R/A/P accounting;
- provider-settlement Banking projection, exact net matching, unmatch immutability, and tenant isolation;
- reporting authority separation and financial control reconciliations.

Live PostgreSQL persistence/reload and multi-process concurrency must be reported separately from one-process test results and must not be marked passed unless executed against `eazinvoice_test` with the dedicated role.

## Outstanding PostgreSQL verification

The following remain open and are carried forward without being represented as passed:

- PostgreSQL persistence and state/report reload verification.
- Live multi-process concurrency and retry verification.
- PostgreSQL test-role isolation from `eazinvoice`.
- Production deployment and runtime verification.

The attempted `pg_hba.conf` correction was rolled back after the PostgreSQL Windows service rejected the reload signal. No authentication correction is active.

## Report

`docs/eazinvoice-remediation-blueprint/152-phase-3c73-accounting-roadmap-continuation-report.md`

## Final verdict

**READY FOR NEXT NARROW IMPLEMENTATION**

The next package is `PAY-SETTLE-CORR-01`, subject to a short policy/readiness gate defining correction-period and replacement economics. Accepted Banking, settlement, Payment, Allocation, customer-advance, A/R, A/P, GST, and reporting authorities remain closed and are not reopened.
