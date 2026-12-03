# PHASE

3C.64 — ACCT-PROVIDER-TAX-02 / PAY-SETTLE-01C Verified Provider Input GST Settlement Accounting Authority

# BASELINE

`HEAD == origin/main == 8452820c2c6417ff91420a2bb09d2d5d0a269f79`.

# IMPLEMENTATION SUMMARY

Implementation was stopped at the controlling prompt's ambiguity stop condition. No production implementation was retained because the required fee-basis decision conflicts with the existing authoritative ProviderSettlement contract.

# CHANGED FILES

Only this blocked implementation report was created. No application, migration, test, configuration, or historical report was changed by the retained result.

# ACCOUNTING ELIGIBILITY

The existing provider tax evidence correctly remains separate from accounting permission. `evidence_verified` is not sufficient to post Input GST. A future implementation still needs a server-derived accounting-eligible decision.

# FEE BASIS

The controlling architecture in Report 137 selected a tax-inclusive interpretation in which the gross provider deduction equals taxable fee plus GST. However, the existing ProviderSettlement authority calculates:

```text
netAmount = grossAmount - feeAmount - feeTaxAmount + adjustmentAmount
```

and the existing simple journal posts `feeAmount` to account 5300 while tax-bearing settlements remain blocked. This means the current persisted model treats `feeAmount` and `feeTaxAmount` as separate deductions, or at minimum does not establish that `feeAmount` already includes tax.

The implementation cannot safely choose between:

- tax-inclusive: `feeAmount = taxableFee + GST`, with net derived from the gross fee; or
- tax-exclusive: `feeAmount = taxableFee`, `feeTaxAmount = GST`, with net derived from both fields.

Choosing either interpretation without an explicit architecture correction could double-count or omit GST and fee expense.

# CGST/SGST AUTHORITY

Existing provider-tax evidence has explicit conserved CGST and SGST components. No new posting authority was added.

# IGST AUTHORITY

Existing provider-tax evidence has explicit conserved IGST components. No new posting authority was added.

# MULTI-SETTLEMENT CONSERVATION

Reports 133/135/136 established component-level conservation and correction lineage. The accounting extension was not allowed to consume those claims until the taxable-fee basis and per-settlement fee allocation contract is resolved.

# JOURNAL ECONOMICS

The intended tax-bearing journal remains structurally:

```text
Dr Actual Bank                 net payout
Dr 5300 Provider Fee Expense   taxable provider fee
Dr 2211/2212/2213             verified GST components
    Cr 1110 Provider Clearing          gross settlement
```

For example, under an inclusive ₹118 deduction, the journal would be Bank ₹882, 5300 ₹100, Input GST ₹18, and Clearing ₹1,000. Under the repository's current exclusive arithmetic, the same economic result would be represented as fee ₹100, fee tax ₹18, and net ₹882. The persisted contract must explicitly select one representation before implementation.

# IDEMPOTENCY

No new GST accounting event or journal identity was introduced. Existing zero-tax settlement idempotency remains unchanged.

# ATOMICITY

No new tax-bearing mutation path was retained. The future implementation must atomically compose evidence eligibility, journal creation, accounting event identity, settlement accounting status, and component consumption.

# POSTGRESQL CONCURRENCY

No new concurrency behavior was introduced. Live PostgreSQL and multi-process verification remain outstanding for the future implementation.

# CORRECTIONS / CREDIT NOTES

No correction, credit-note, reversal, or historical GST reclassification behavior was implemented. Existing evidence lineage remains evidence-only.

# ZERO-TAX COMPATIBILITY

The accepted PAY-SETTLE-01B zero-tax path remains unchanged and continues to use:

```text
Dr Actual Bank
Dr 5300 Provider Fees
    Cr 1110 Provider Clearing
```

# TENANT ISOLATION

No changes were made. Existing tenant, provider, merchant, currency, Payment, refund/reversal, and bank-mapping safeguards remain authoritative.

# ACCOUNTING CHART AUTHORITY

The canonical accounts remain 1110 Provider Clearing, 5300 Provider Fees, 2211 Input CGST, 2212 Input SGST, and 2213 Input IGST. No account resolution changes were retained.

# BANKING INERTNESS

No Banking or reconciliation behavior was changed.

# FOCUSED TESTS

The attempted tax-bearing implementation exposed the fee-basis contradiction before it could be accepted. Its new tests were removed with the incomplete implementation. No 3C.64 focused test suite is claimed as passing.

# REGRESSIONS

No final 3C.64 regression result is claimed because implementation was stopped before a valid candidate existed. Prior baseline verification remains available from Report 137.

# LINT

No final 3C.64 implementation lint result is claimed.

# BUILD

No final 3C.64 implementation build result is claimed.

# POSTGRESQL VERIFICATION

No 3C.64 persistence changes were retained. Live PostgreSQL verification remains outstanding for the future package.

# DIFF CHECK

The retained application/test diff for 3C.64 is empty. Only the unrelated pre-existing Android modification and untracked workspace artifacts remain outside this report.

# LIVE VERIFICATION OUTSTANDING

- Live PostgreSQL authority and concurrency verification.
- Live provider tax-document contract verification.
- Legal/tax-policy confirmation of the fee-basis and Input GST eligibility model.

# BLOCKERS

**Fee-basis authority is unresolved.** Report 137 requires a tax-inclusive implementation boundary, while the existing ProviderSettlement arithmetic stores and consumes `feeAmount` and `feeTaxAmount` separately. A small prerequisite architecture correction must explicitly choose the representation and define the exact reconciliation between settlement fee, taxable fee, GST, and net payout before 3C.64 can safely post any GST journal.

# REPORT

Report 138 — 3C.64 blocked implementation report.

# STAGING / COMMIT / PUSH

No staging, commit, or push was performed. The working tree's unrelated Android modification and untracked artifacts were preserved.

# FINAL VERDICT

**BLOCKED — CORRECTION REQUIRED**

Recommended next step: a small read-only fee-basis authority correction/readiness gate resolving whether ProviderSettlement `feeAmount` is tax-inclusive or tax-exclusive, and specifying the migration/compatibility rule for existing zero-tax and tax-bearing evidence before reattempting 3C.64.
