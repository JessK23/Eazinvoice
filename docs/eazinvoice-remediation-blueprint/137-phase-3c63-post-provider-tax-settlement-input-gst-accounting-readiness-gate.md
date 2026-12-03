# PHASE

3C.63 — Post-Provider-Tax Architecture / Settlement Input GST Accounting Readiness Gate

# BASELINE

`HEAD == origin/main == 8452820c2c6417ff91420a2bb09d2d5d0a269f79` on `main`.

# WORKING-TREE / STAGING SAFETY

The staging index was empty. No application code, migration, test, configuration, or existing report was modified. The existing `android/app/build.gradle` modification and untracked workspace artifacts remain untouched. Only this architecture report was created; no staging, commit, push, reset, clean, stash, restore, or destructive migration was performed.

# CURRENT-STATE AUTHORITY INVENTORY

The repository now contains the following relevant authorities:

- Provider payment capture and receipt accounting remain owned by Payment/PAY-ATOMIC.
- `1110` is the governed Provider Clearing account.
- `5300` is the governed provider-fee expense account.
- ProviderSettlement owns gross, net, fee, linked Payments, destination bank, provider identity, and simple settlement accounting status.
- Provider tax evidence is stored separately in tenant-scoped `providerTaxDocuments`.
- Reports 131/133/135 and acceptance Report 136 establish immutable tax-document identity, component-economic identity, correction lineage, and exact multi-settlement CGST/SGST/IGST conservation.
- Canonical Input CGST, Input SGST, and Input IGST accounts are `2211`, `2212`, and `2213`, respectively.
- Migration 025 and the canonical chart fingerprint are already required by settlement accounting.
- Purchase-side Input GST journals and correction patterns exist as reusable accounting primitives, but provider-tax evidence remains a distinct authority.
- Banking and reconciliation remain separate and ledger-inert for tax-document recognition.

# CURRENT ACCOUNTING MODEL

The accepted simple settlement class is:

```text
Dr Actual Bank                 net
Dr 5300 Provider Fee Expense   fee
    Cr 1110 Provider Clearing          gross
```

For a tax-bearing settlement, the safe extension is only possible after proving whether `feeAmount` is the gross provider deduction and the tax document supplies the taxable fee base. Under that explicit gross-fee interpretation, a ₹1,000 gross settlement with ₹118 total fee, ₹100 taxable fee, ₹9 CGST, and ₹9 SGST produces:

```text
Dr Actual Bank                 ₹882
Dr 5300 Provider Fee Expense   ₹100
Dr 2211 Input CGST             ₹9
Dr 2212 Input SGST             ₹9
    Cr 1110 Provider Clearing          ₹1,000
```

The journal is balanced and avoids both double-expensing the tax and double-recognizing the provider fee. An IGST example substitutes `Dr 2213 Input IGST` for the two intra-state lines.

The repository does not yet establish that every historical/provider `feeAmount` uses this exact inclusive convention. Therefore the next implementation must require an explicit fee-basis contract and exact reconciliation before posting.

# ACCOUNTING ELIGIBILITY

`status: verified` and `evidence_verified` mean provider evidence passed the evidence authority. They do not authorize Input GST recognition. A future accounting-eligible decision must additionally require:

- trusted final tax-document evidence and immutable provenance;
- valid provider tax identity and explicit component authority;
- exact taxable-fee plus tax reconciliation to the linked settlement fee consumption;
- exact per-settlement taxable-fee/component allocations for multi-settlement documents;
- supported jurisdiction and place-of-supply evidence;
- a governed business tax registration/ITC eligibility decision, without claiming legal eligibility from provider evidence alone;
- an open posting period and current Migration 025/chart fingerprint;
- no duplicate component accounting action, supersession, reversal, or conflicting correction;
- valid tenant, provider, merchant, currency, settlement, and destination consistency.

Until all conditions hold, the settlement remains ledger-inert/manual review.

# EVIDENCE AND COMPONENT-IDENTITY SUFFICIENCY MATRIX

| Concern | Current evidence authority | Ready for posting? |
|---|---|---|
| Document identity/replay | Business/provider/merchant/document/version plus fingerprint | Yes, structurally |
| Component economics | Settlement/component/action-version claim identity | Yes, structurally |
| Multi-settlement tax components | Exact independent CGST/SGST/IGST conservation | Yes, structurally |
| Taxable fee allocation across settlements | Aggregate taxable fee is preserved, but per-settlement taxable-fee basis is not yet authoritative | No; next package must close |
| Provider fee basis | Not yet explicit as inclusive/exclusive contract | No; next package must close |
| Jurisdiction/provenance | Preserved and validated as evidence | Conditional |
| Legal ITC eligibility | Not established by provider evidence alone | No; governed eligibility required |
| Accounting action identity | Future consumer only; no GST journal identity exists | No; next package must add |
| Correction/reversal posting | Evidence lineage exists; compensating journal authority does not | No; next package must add |

# FEE / GST ACCOUNTING MODEL

The next package must choose and persist one explicit fee convention. The narrow safe choice is: `ProviderSettlement.feeAmount` represents the gross amount deducted from clearing, while the provider tax document supplies taxable fee and tax components whose sum equals that gross fee for the covered settlement(s). If the provider evidence is exclusive-fee or otherwise incomparable, it remains manual review rather than being silently converted.

For a multi-settlement document, each settlement link must carry enough taxable-fee allocation to prove, in minor units:

```text
sum(link taxable fee) + sum(link CGST + SGST + IGST) = sum(link consumed fee)
```

Each component must also conserve to the document total. Aggregate document equality alone is insufficient.

# LIFECYCLE AND CORRECTION / REVERSAL DESIGN

Tax evidence remains append-only. The future accounting consumer should create one durable accounting action per component-economic identity and action version. A correction or credit note must not mutate a posted journal or reuse the original action. Where legally/accountingly supported, it should create an explicit compensating reversal followed by a successor recognition entry; otherwise it remains manual review. A correction received after posting must be period-aware and must fail closed in a closed period until an allowed correction period is selected by governed accounting policy.

Cancellation, rejection, unsupported adjustment, TDS, FX, and uncertain ITC evidence must not create journals.

# IDEMPOTENCY, CONCURRENCY, AND CRASH RECOVERY

The implementation must compose ProviderSettlement, provider-tax evidence, accounting authority validation, journal creation, and accounting-status/action update inside one authoritative PostgreSQL transaction. It must lock the settlement/component authority, enforce a durable unique accounting action for `(business, provider, merchant, settlement/component economic identity, accounting action version)`, and make retries converge to the existing journal.

The journal must never commit while the ProviderSettlement/action state remains unmarked, nor may action state commit without the journal. A crash before commit must leave neither effect; a retry after commit must discover the existing action. Live PostgreSQL and multi-process concurrency remain operational verification items.

# REPORTING AND HISTORICAL SAFETY INVARIANTS

- 1110 clearing decreases only once for each settlement consumption.
- 5300 contains only the taxable fee expense under the selected fee convention, not the tax component.
- 2211/2212/2213 increase only for an accounting-eligible explicit component.
- Bank net remains the actual provider payout and is not changed by tax-document recognition.
- A/R, Payment, Allocation, Customer Advance, Invoice, and PAY-ATOMIC economics are unchanged.
- Trial Balance remains balanced; P&L receives only the taxable fee expense; Balance Sheet carries clearing, bank, and Input GST correctly.
- Input GST reports consume only posted provider-tax journals and retain source component/document lineage.
- Historical journals are immutable; corrections are compensating entries in an allowed period.
- Banking reconciliation remains separate and does not become a tax-posting authority.

# FAILURE / MANUAL-REVIEW MATRIX

| Condition | Required result |
|---|---|
| Missing/aggregate-only tax components | Block/manual review |
| Component mismatch or non-conservation | Block/manual review |
| Fee basis not proven | Block/manual review |
| Taxable fee + tax differs from consumed provider fee | Block/manual review |
| Missing/ambiguous jurisdiction or provider tax identity | Block/manual review |
| Uncertain ITC eligibility or missing business tax authority | Block/manual review |
| Duplicate component/action identity | Idempotent replay or fail closed |
| Competing correction successor | Preserve evidence, no journal |
| Closed posting period | Block until governed correction period exists |
| TDS, withholding, FX, unsupported adjustment | Ledger-inert |
| Cross-tenant/provider/merchant/currency mismatch | Reject/fail closed |
| Migration 025 incomplete/stale | Ledger-inert |
| PostgreSQL transaction failure | Roll back both journal and settlement action |

# ARCHITECTURAL BLOCKERS

No blocker requires redesign of the evidence authority. Two prerequisites must be explicit in the next implementation boundary:

1. A governed fee-basis and per-settlement taxable-fee allocation contract. Current evidence validates tax components but does not, by itself, prove that the taxable fee plus tax equals the exact fee consumed from each settlement.
2. A provider-tax accounting eligibility/action authority that separates `evidence_verified` from `accounting_eligible`, validates period and ITC governance, and creates exactly-once tax-bearing settlement journals with correction/reversal handling.

These are implementation scope requirements for the next narrow package, not reasons to reopen 3C.61/61A/61B.

# SMALLEST RECOMMENDED NEXT IMPLEMENTATION PACKAGE

**ACCT-PROVIDER-TAX-02 / PAY-SETTLE-01C — Verified Provider Input GST Settlement Accounting Authority.**

Allowed scope:

- Add explicit fee-basis and per-settlement taxable-fee allocation validation/authority.
- Add accounting-eligibility resolution separate from evidence verification.
- Reuse canonical 5300, 2211, 2212, 2213, and 1110 authorities.
- Post only fully evidenced CGST/SGST/IGST settlement journals atomically with durable component/action identity.
- Preserve current zero-tax PAY-SETTLE-01B behavior unchanged.
- Add idempotent retry, crash rollback, correction/reversal, closed-period, tenant isolation, and concurrency tests.
- Keep Banking, TDS, FX, unsupported adjustments, UI, and provider HTTP integration out of scope.

Forbidden scope:

- No aggregate-tax inference or 50/50 splitting.
- No automatic legal ITC claim from provider evidence alone.
- No mutation of historical journals.
- No posting when fee basis, component allocation, period, Migration 025, or eligibility is ambiguous.
- No Banking reconciliation or bank statement mutation.

# TEST RESULTS

Required read-only verification completed:

- Focused/cumulative relevant suite with elevated localhost access: **293 passed, 0 failed**.
- Initial sandbox run produced only environment `EACCES` failures for localhost HTTP/PostgreSQL access; it was not treated as a product result.
- `npm run lint`: **PASS**.
- `npm run build`: **PASS**.
- `npm run db:verify-state`: **PASS**.
- `npm run db:verify-reports`: **PASS**.
- `git diff --check`: **PASS**, with expected Windows line-ending warnings only.

# OUTSTANDING LIVE VERIFICATION

- Live PostgreSQL production-authority verification: outstanding for the future implementation/acceptance.
- Live PostgreSQL multi-process concurrency: outstanding.
- Live Razorpay provider tax-document contract and legal ITC evidence: outstanding.

# REPORT

Report 137 — Post-Provider-Tax Architecture / Settlement Input GST Accounting Readiness Gate.

# FINAL VERDICT

**A — READY FOR NARROW IMPLEMENTATION:** ACCT-PROVIDER-TAX-02 / PAY-SETTLE-01C may be implemented within the allowed boundary above. The existing evidence authority is sufficient as a foundation, but no GST-bearing settlement may post until the new fee-basis, accounting-eligibility, and atomic journal authority are implemented and independently accepted.
