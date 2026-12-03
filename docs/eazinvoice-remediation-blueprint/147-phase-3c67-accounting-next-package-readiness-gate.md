# Phase 3C.67 — Accounting Architecture and Next Implementation Readiness Gate

## Mode and baseline

This is a read-only architecture review. No production code, staging, commit, push, deployment, Render configuration, Android files, or unrelated artifacts were changed.

Verified baseline:

```text
branch       main
HEAD         4bdc24b5eaf8658da139ecf98d98f3cd0ad57446
origin/main  4bdc24b5eaf8658da139ecf98d98f3cd0ad57446
```

The staging index was empty before this report was created. The pre-existing Android modification and unrelated untracked reports/artifacts remain preserved.

## Completed authorities

The repository now contains the following accepted accounting/payment authorities:

- Canonical A/R outstanding calculation, including credit-note effects.
- Canonical Payment, Payment Allocation, Customer Advance, and PAY-ATOMIC completion.
- Provider settlement identity, provider evidence validation, provider/merchant/tenant linkage, and duplicate payout identity.
- Provider Clearing account `1110` and actual-bank destination validation.
- Governed provider-fee authority `5300`.
- Provider tax-document evidence with immutable component-economic identity, settlement linkage, conservation checks, and single-successor correction lineage.
- Verified Input GST settlement posting to canonical `2211`/`2212`/`2213` accounts, with explicit taxable-fee allocation and zero-tax compatibility.
- Atomic settlement posting with financial-event idempotency, clearing-availability checks, refund/reversal lineage checks, prior-settlement consumption, Migration 025 authority validation, and immutable posted journals.
- Banking statement import, internal bank-transaction projection, explicit match/unmatch operations, tenant/business scoping, and reconciliation summaries.

The accepted settlement journal is structurally:

```text
Dr Actual Bank       net amount
Dr 5300              provider fee
Dr Input GST         verified GST components, when eligible
Cr 1110              gross provider settlement
```

Evidence verification does not itself authorize posting. Tax eligibility and canonical account authority are resolved inside the authoritative mutation boundary.

## Current end-to-end state

The committed accounting path is now:

```text
Invoice → A/R → Payment → Customer Advance → Allocation
        → Provider Clearing 1110 → ProviderSettlement
        → Actual Bank + Provider Fee + eligible Input GST
```

The provider settlement posting implementation is deliberately limited to the supported simple class. It remains ledger-inert for unsupported or ambiguous cases.

## Verified outstanding settlement limitations

The following are not silently inferred or posted by the current authority:

- Provider tax-document corrections after a settlement has already posted; correction lineage blocks a final eligible tax document, but a journal reversal/replacement authority is not implemented.
- Withholding/TDS.
- Nonzero provider adjustments, reserves, chargebacks, rebates, and other adjustment semantics.
- FX or currency-conversion settlement accounting.
- Ambiguous fee basis or missing explicit taxable-fee allocation.
- Live provider and live PostgreSQL multi-process verification.

These limitations are safe only because the current implementation fails closed. They are not reasons to broaden the next package into a combined tax, withholding, adjustment, and FX redesign.

## Banking readiness finding

Banking has a functioning backend and Web operational surface. The Web layer delegates matching and unmatching to the backend and does not perform accounting locally. Existing acceptance evidence still leaves browser/runtime production verification outstanding.

The current repository has a more immediate structural gap: `buildInternalBankTransactions` projects posted journals only for the source types `payment`, `vendor_payment`, payment reversals/refunds, and `manual`. It does not include `provider_settlement`. The provider settlement journal therefore changes the actual-bank ledger but is not exposed as an internal Banking candidate for statement matching.

The same projection currently has no provider-settlement source-record branch for payout reference metadata. Consequently, even where the bank amount is present in the ledger, Banking cannot reliably suggest or display the provider payout identity/UTR as a matchable internal transaction.

This is a genuine Page/authority gap, not an accounting-posting defect: the settlement journal is already authoritative, while Banking's read/projection layer does not consume that authority.

## Input GST readiness

Input GST posting is accepted for the supported evidence-complete class. The implementation validates all three canonical accounts uniquely and semantically, consumes explicit component and taxable-fee evidence, preserves conservation and idempotency, and leaves invalid authority ledger-inert.

The current repository does not establish a separate posted-tax correction/reversal journal authority. Provider tax evidence corrections remain a future accounting package. Existing GST reporting can consume accounting balances/register data, but this review does not treat that as proof of a complete provider-tax correction workflow.

## Journal immutability, idempotency, and reversal status

Posted journals are treated as immutable and settlement posting uses a durable financial-event identity. Repeated settlement posting converges to the existing event/journal rather than creating a second accounting effect. Refund/reversal and prior-settlement reductions are checked before clearing is consumed, with lineage de-duplication for the same economic reduction.

The remaining reversal gap is at the provider-settlement correction level: there is no accepted authority yet for reversing or replacing an already-posted settlement journal when a later provider correction, tax correction, adjustment, withholding, or FX fact arrives. The current safe behavior is to block such cases, not to mutate a posted journal.

## Concurrency verification

The accepted architecture uses the existing PostgreSQL authoritative mutation boundary, transaction context, locking/CAS protections, and awaited persistence contract. The relevant test/report history still records live multi-process PostgreSQL concurrency as unexecuted or environment-limited. That is an operational verification limitation, not evidence that the current structural authority should be replaced.

Any next package must preserve this mutation boundary and must not introduce an independent reconciliation or settlement persistence authority.

## Ranked next-package selection

| Rank | Candidate | Assessment |
| --- | --- | --- |
| 1 | `PAY-SETTLE-BANK-01` — Provider Settlement to Banking Reconciliation Linkage | Recommended. Smallest concrete gap: expose posted `provider_settlement` actual-bank journal lines to Banking with payout identity, tenant scope, amount/currency/date, and explicit matching. It completes the already-posted clearing-to-bank path without changing financial posting authority. |
| 2 | Provider tax correction/reversal accounting | Financially important, but broader and safely blocked today. It requires period/correction policy, reversal/replacement journals, GST consumption lineage, and reporting treatment. It should follow or be separately prioritized after the Banking projection gap is closed. |
| 3 | Provider TDS/withholding and adjustment authority | Requires new evidence contracts and ledger semantics; not safe to combine with Banking linkage. |
| 4 | FX settlement authority | Requires currency, rate, gain/loss, and reporting policy; clearly outside the current narrow settlement class. |

No new accounting authority should be inferred for candidates ranked 2–4 from existing fields.

## Recommended implementation package

### `PAY-SETTLE-BANK-01 — Provider Settlement Banking Reconciliation Linkage`

Implement only the projection/linkage needed for Banking to recognize an already-posted provider settlement journal as an internal actual-bank transaction.

Required scope:

1. Include `provider_settlement` in the Banking internal-transaction source set only when the journal is posted and the line belongs to the mapped actual-bank ledger account.
2. Resolve the provider settlement source record by journal `sourceId`, scoped to the same business, and expose safe metadata such as provider, payout/settlement ID, merchant account reference where appropriate, settlement date, currency, and provenance reference without exposing secrets.
3. Preserve existing amount, direction, date-window, currency, tenant, and matched-amount calculations.
4. Allow existing explicit match/unmatch authorities to operate on the projected provider-settlement candidate without posting, reversing, or changing the settlement journal.
5. Keep ProviderSettlement and accounting journals as the financial authorities. Banking may add only reconciliation-link state.
6. Add focused tests for exact net payout matching, payout-reference suggestion, partial/duplicate match protection, cross-business rejection, currency/date mismatch, unposted settlement exclusion, and unmatch-without-accounting-reversal.

## Implementation prerequisites

- Preserve baseline `4bdc24b5eaf8658da139ecf98d98f3cd0ad57446` and the current AUTH-01/PostgreSQL mutation contract.
- Confirm the existing match/unmatch API accepts a source type and source ID without requiring a new accounting endpoint.
- Keep the change in Banking projection/API/tests/reporting surfaces; do not alter settlement journal arithmetic or tax eligibility.
- Maintain the existing business/tenant and bank-account ledger mapping checks.

## Explicit exclusions

- No provider tax correction/reversal journals.
- No TDS/withholding, nonzero adjustments, reserves, chargebacks, or FX accounting.
- No changes to `1110`, `5300`, `2211`, `2212`, `2213`, Migration 025, Payment, Allocation, Customer Advance, or PAY-ATOMIC authorities.
- No automatic matching, automatic settlement finalization, or browser-side accounting.
- No provider API integration, live Razorpay work, deployment, staging, commit, or push in the implementation package.

## Independent acceptance criteria

The future acceptance gate must independently prove:

- A posted provider settlement produces exactly one matchable actual-bank candidate with the correct net amount, currency, date, payout identity, and business scope.
- An unposted, blocked, tax-ineligible, or malformed settlement produces no Banking candidate.
- A provider settlement cannot be projected into another business or another bank account.
- A statement line with the exact net payout can be explicitly matched once; duplicate/over-amount matching fails closed.
- Unmatch removes only reconciliation state and does not reverse or edit the provider settlement journal, financial event, clearing balance, fee, GST, Payment, or Allocation.
- Existing payment/vendor/manual Banking candidates remain unchanged.
- Persistence/reload preserves the projection and match lineage.
- Focused Banking tests, relevant accounting regressions, lint/build, `git diff --check`, and PostgreSQL state/report checks pass; live PostgreSQL/provider verification remains clearly reported if unavailable.

## Final verdict

**READY FOR NARROW IMPLEMENTATION**

The next safe package is `PAY-SETTLE-BANK-01 — Provider Settlement Banking Reconciliation Linkage`. It closes a concrete repository-proven gap without expanding settlement accounting or introducing a second financial authority.
