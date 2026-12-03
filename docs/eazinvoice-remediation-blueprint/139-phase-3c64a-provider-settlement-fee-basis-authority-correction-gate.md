# PHASE

3C.64A — Provider Settlement Fee-Basis Authority Correction Gate

# BASELINE

`HEAD == origin/main == 8452820c2c6417ff91420a2bb09d2d5d0a269f79` on `main`.

# MODE AND SCOPE

This was a read-only architecture and contract assessment. No production code, migration, test, configuration, or existing report was changed. No staging, commit, push, reset, clean, stash, or destructive operation was performed.

# WORKING-TREE / STAGING SAFETY

The index was empty before this report. The pre-existing `android/app/build.gradle` modification and the existing untracked workspace reports, temporary files, and artifacts remain untouched. Only this Report 139 was created.

# CURRENT CONTRACT

The authoritative `createProviderSettlementLocal` path in `apps/api/src/store.js` parses `grossAmount`, `feeAmount`, `feeTaxAmount`, and `adjustmentAmount` as separate values and enforces:

```text
netAmount = grossAmount - feeAmount - feeTaxAmount + adjustmentAmount
```

The equality is checked in minor units. A supplied `netAmount` must match the calculated value. The persisted settlement retains separate `feeAmount`, `feeTaxAmount`, `taxComponents`, `adjustments`, `withholding`, and `netAmount` fields.

The current simple settlement journal in `apps/api/src/accounting-service.js` posts `feeAmount` to account `5300`, posts `netAmount` to the actual bank, and credits `1110` for `grossAmount`. The simple posting authority explicitly rejects nonzero `feeTaxAmount`, tax components, withholding, and unsupported adjustments. Therefore tax-bearing settlements are currently ledger-inert rather than silently posted.

# FEE-BASIS EVIDENCE

The current EazInvoice contract establishes the following internal meaning:

- `feeAmount` is the provider-fee amount excluding the separately represented provider tax.
- `feeTaxAmount` is the aggregate tax charged on that fee.
- `taxComponents.cgstAmount`, `sgstAmount`, and `igstAmount` provide the explicit component split when present.
- Both amounts are deductions from gross when deriving the actual net payout.

This is not an assumption adopted from the proposed GST journal. It follows directly from the persisted fields, the enforced net equation, and the existing journal consumer. The current contract is therefore **tax-exclusive**.

The conclusion is limited to the EazInvoice settlement contract. It does not claim that every historical Razorpay export or every future provider payload already supplies sufficient evidence to populate that contract. If provider evidence cannot prove the separate fee and tax amounts, the settlement must remain evidence-only/manual-review and must not be converted by inference.

# SELECTED FEE-BASIS MODEL

The authoritative model for the next implementation is:

```text
feeAmount    = taxable provider fee, excluding GST
feeTaxAmount = verified GST charged on that provider fee
netAmount    = grossAmount - feeAmount - feeTaxAmount + adjustmentAmount
```

For the supported tax-bearing class, the provider tax document must reconcile its taxable fee exactly to the consumed settlement `feeAmount`, and its explicit tax components exactly to `feeTaxAmount`. No tax-inclusive reinterpretation should be introduced into the existing fields.

Report 137's tax-inclusive wording is superseded only on this fee-basis point. Its safeguards concerning evidence trust, tax-component conservation, accounting eligibility, immutable lineage, tenant isolation, migration authority, atomicity, and ledger inertness remain applicable.

# NET SETTLEMENT EQUATION

The exact equation is:

```text
netAmount = grossAmount - feeAmount - feeTaxAmount + adjustmentAmount
```

For the narrow zero-tax settlement class, `feeTaxAmount = 0` and `adjustmentAmount = 0`, so this reduces to `netAmount = grossAmount - feeAmount`.

An adjustment is not a hidden fee or tax. The existing settlement authority records it separately and the current simple journal rejects nonzero adjustments and withholding. Any future adjustment class needs its own governed accounting authority rather than being folded into provider fee expense.

# TAXABLE-FEE RECONCILIATION

For a tax-bearing settlement, accounting eligibility requires all of the following in minor units:

```text
providerTaxDocument.taxableFeeAmount == consumed settlement.feeAmount
providerTaxDocument.totalTax == consumed settlement.feeTaxAmount
cgstAmount + sgstAmount + igstAmount == totalTax
grossAmount - feeAmount - feeTaxAmount + adjustmentAmount == netAmount
```

For a document covering multiple settlements, each settlement link must carry an explicit taxable-fee allocation as well as explicit tax-component allocations. Aggregate document equality alone is insufficient. Proportional or 50/50 inference is not an authority.

# CGST/SGST TREATMENT

When verified provider evidence establishes an intra-state split, the future journal uses the taxable fee as expense and the explicit components as Input GST:

```text
Dr 5300 Provider Fee Expense   feeAmount
Dr 2211 Input CGST             cgstAmount
Dr 2212 Input SGST             sgstAmount
    Cr 1110 Provider Clearing          grossAmount
```

The bank debit is `netAmount`. The tax component is not deducted again from `5300` and is not added to the fee expense.

# IGST TREATMENT

When verified evidence establishes an inter-state split, the future journal uses:

```text
Dr 5300 Provider Fee Expense   feeAmount
Dr 2213 Input IGST             igstAmount
    Cr 1110 Provider Clearing          grossAmount
```

The bank debit remains `netAmount`. Geographic inference must not manufacture IGST; the provider tax document and governed jurisdiction evidence must establish it.

# MULTI-SETTLEMENT ALLOCATION

The accepted evidence authority already conserves explicit CGST/SGST/IGST components and correction lineage. It does not by itself prove a taxable-fee basis for every individual settlement link. The next implementation must therefore require, for every linked settlement:

```text
sum(link.taxableFeeAmount) == sum(link.consumed feeAmount)
sum(link.cgstAmount) == document.cgstAmount
sum(link.sgstAmount) == document.sgstAmount
sum(link.igstAmount) == document.igstAmount
```

Where a provider document does not expose deterministic per-settlement taxable-fee allocation, the tax-bearing settlement remains blocked/manual review. A document-level taxable fee must not be allocated silently across settlements.

# ACCOUNTING ELIGIBILITY

`evidence_verified` is not accounting permission. A separate server-derived accounting-eligible decision must require:

- trusted final provider tax evidence and immutable provenance;
- business, provider, merchant, currency, and settlement lineage consistency;
- tax-exclusive fee-basis proof under the current settlement contract;
- exact taxable-fee and tax-component reconciliation;
- explicit per-settlement allocations for multi-settlement documents;
- valid jurisdiction and governed business tax/ITC eligibility;
- current Migration 025 and canonical chart fingerprint;
- active canonical accounts `1110`, `5300`, `2211`, `2212`, and/or `2213`, plus a valid actual bank destination;
- open posting period and no unsupported TDS, withholding, FX, adjustment, refund, reversal, or correction condition;
- durable exactly-once accounting action identity.

Any ambiguity remains ledger-inert.

# JOURNAL EXAMPLES

## Zero-tax settlement — currently supported

For gross ₹1,000, fee ₹100, tax ₹0, adjustment ₹0, net ₹900:

```text
Dr Actual Bank                 ₹900
Dr 5300 Provider Fee Expense   ₹100
    Cr 1110 Provider Clearing          ₹1,000
```

## Tax-exclusive CGST/SGST — future supported class

For gross ₹1,000, fee ₹100, GST ₹18 (`CGST ₹9 + SGST ₹9`), adjustment ₹0, net ₹882:

```text
Dr Actual Bank                 ₹882
Dr 5300 Provider Fee Expense   ₹100
Dr 2211 Input CGST             ₹9
Dr 2212 Input SGST             ₹9
    Cr 1110 Provider Clearing          ₹1,000
```

## Tax-exclusive IGST — future supported class

For gross ₹1,000, fee ₹100, IGST ₹18, adjustment ₹0, net ₹882:

```text
Dr Actual Bank                 ₹882
Dr 5300 Provider Fee Expense   ₹100
Dr 2213 Input IGST             ₹18
    Cr 1110 Provider Clearing          ₹1,000
```

## Tax-inclusive interpretation — not compatible with the current fields

If a ₹118 total deduction contains ₹100 taxable fee plus ₹18 GST, representing `feeAmount = 118` and `feeTaxAmount = 18` would calculate net as `gross - 118 - 18`, producing ₹864 from ₹1,000 rather than the economically correct ₹882. The current contract can represent this transaction as `feeAmount = 100`, `feeTaxAmount = 18`; otherwise the contract would require an explicit migration/change. The tax-inclusive interpretation must therefore be blocked, not silently substituted.

# ZERO-TAX COMPATIBILITY

The existing zero-tax PAY-SETTLE-01B path remains unchanged. `feeTaxAmount = 0` and empty/zero tax components continue to support the simple journal. The new GST authority must not require a tax document for a genuine zero-tax settlement and must not alter existing `1110 → actual bank + 5300` economics.

# HISTORICAL COMPATIBILITY

No historical settlement or journal is rewritten. Existing zero-tax settlements retain their current meaning. Existing tax-bearing records whose source evidence cannot be reconciled to the tax-exclusive contract remain blocked/manual review. No inclusive-to-exclusive reinterpretation may be applied retroactively without an explicit migration and provider-evidence authority decision.

# PROVIDER CONTRACT GAPS

This gate establishes the EazInvoice-side contract, not live Razorpay semantics. Live provider verification remains needed to prove that each payout/tax document supplies:

- separate provider fee and tax values;
- a deterministic relationship between tax document and payout/settlement;
- explicit GST component and jurisdiction data;
- deterministic taxable-fee allocations when one tax document covers multiple payouts.

If Razorpay evidence supplies only an aggregate deduction or cannot establish the fee basis, EazInvoice must keep that settlement ledger-inert.

# TEST RESULTS

The focused read-only regression run completed:

```text
node --test --test-isolation=none --test-concurrency=1 \
  tests/provider-settlement-accounting.test.js \
  tests/provider-tax-document.test.js
```

Result: **29 passed, 0 failed**.

The passing cases include simple journal accounting, idempotent replay, tax-bearing ledger inertness, Migration 025 enforcement, clearing consumption, refund/reversal lineage de-duplication, incompatible account semantics, tax evidence identity, trust-boundary protection, cross-tenant linkage, correction lineage, multi-settlement conservation, and state reconstruction.

# LIVE VERIFICATION OUTSTANDING

- Live Razorpay settlement/tax-document contract verification.
- Live PostgreSQL persistence and multi-process concurrency verification for the future tax journal.
- Legal/tax-policy confirmation of Input GST eligibility and correction-period treatment.

These are runtime/legal verification items, not reasons to reinterpret the current persisted fee contract.

# ARCHITECTURE BLOCKERS

No production-code prerequisite is required to resolve the fee-basis contradiction. The next implementation must correct the 3C.64 boundary to use the tax-exclusive contract and must add explicit per-settlement taxable-fee allocation authority. It must not implement the Report 137 tax-inclusive formula.

# NEXT IMPLEMENTATION PACKAGE

**ACCT-PROVIDER-TAX-02 / PAY-SETTLE-01C — corrected 3C.64 implementation.**

The package may proceed after its prompt/report is corrected to:

- preserve `feeAmount` as tax-exclusive provider-fee expense;
- consume `feeTaxAmount` only as verified explicit GST;
- reconcile taxable fee and tax to the settlement equation;
- require deterministic per-settlement taxable-fee/component allocations;
- derive `accounting_eligible` separately from `evidence_verified`;
- post balanced tax-bearing journals atomically and idempotently;
- preserve zero-tax behavior;
- remain ledger-inert for ambiguous fee basis, unsupported adjustments, TDS, FX, uncertain ITC, invalid lineage, or stale accounting authority.

# REPORT

Report 139 — Phase 3C.64A Provider Settlement Fee-Basis Authority Correction Gate.

# STAGING / COMMIT / PUSH

No staging, commit, or push was performed. Report 139 is intentionally the only new file created by this gate. The unrelated Android modification and untracked workspace backlog remain outside Git.

# FINAL VERDICT

**A — TAX-EXCLUSIVE CONTRACT CONFIRMED; READY FOR CORRECTED 3C.64 IMPLEMENTATION**

The current EazInvoice settlement authority is tax-exclusive: `feeAmount` is the taxable provider fee, `feeTaxAmount` is the separately verified GST deduction, and both participate independently in the enforced net equation. Correct Report 137's conflicting inclusive-fee wording before implementing 3C.64; do not change production code in this gate.
