# PHASE

3C.65 — Independent Final Acceptance of ACCT-PROVIDER-TAX-02 / PAY-SETTLE-01C

# BASELINE

Expected baseline: `HEAD == origin/main == 8452820c2c6417ff91420a2bb09d2d5d0a269f79`.

# MODE

Independent adversarial acceptance only. No production code, tests, migration, configuration, or existing report was modified. No staging, commit, push, reset, clean, stash, restore, or deletion was performed.

# DIFF BOUNDARY

The candidate implementation diff contains:

- `apps/api/src/store.js`
- `apps/api/src/accounting-service.js`
- `tests/provider-settlement-accounting.test.js`
- `tests/provider-tax-document.test.js`
- Report 140 as an untracked candidate report

The staging index is empty. The pre-existing Android modification and unrelated untracked artifacts remain untouched.

# FEE BASIS

**ACCURATE.** The implementation preserves the authoritative tax-exclusive contract:

```text
netAmount = grossAmount - feeAmount - feeTaxAmount + adjustmentAmount
```

It does not reinterpret `feeAmount` as tax-inclusive or subtract GST from the fee expense a second time. Nonzero adjustments remain outside the supported posting class.

# TAXABLE-FEE AUTHORITY

**SUBSTANTIALLY ACCURATE.** Single-settlement documents reconcile the authoritative document taxable fee to the linked settlement fee. Multi-settlement documents now require explicit `taxableFeeAmount` on every link and conserve the allocation to the document total. GST arithmetic alone cannot establish taxable-fee authority.

Cross-tenant, wrong-provider, wrong-merchant, currency-mismatch, duplicate-link, under-allocation, over-allocation, and fee-mismatch paths fail closed in the inspected implementation/tests.

# ACCOUNTING ELIGIBILITY

**ACCURATE IN PRINCIPLE.** The posting path derives eligibility server-side from a verified, linked provider tax document and exact fee/component reconciliation. Client-provided `accounting_eligible`, accounting status, and tax claims are not accepted as authority.

# GST CONSERVATION

**ACCURATE FOR THE COVERED PATH.** The implementation separately reconciles CGST, SGST, and IGST components to settlement `feeTaxAmount`, rejects mixed jurisdiction, and emits only nonzero component lines. Component-economic identity and document conservation remain enforced by the existing provider-tax authority.

# JOURNAL ECONOMICS

**ACCURATE.** Supported tax-bearing journals use:

```text
Dr Actual Bank                 netAmount
Dr 5300 Provider Fee Expense   feeAmount
Dr 2211/2212/2213             explicit GST components
    Cr 1110 Provider Clearing          grossAmount
```

The focused tests independently checked exact CGST/SGST and IGST journal lines and balanced totals.

# CANONICAL ACCOUNTS

**BLOCKER — INCOMPLETE AUTHORITY VALIDATION.** The new GST journal path resolves each Input GST account using the first active tenant account matching account code and role:

- `2211` / `input_cgst`
- `2212` / `input_sgst`
- `2213` / `input_igst`

Unlike the existing provider-fee resolver, this path does not reject duplicate candidates and does not validate account type, normal balance, or the complete canonical semantic definition before using the account. A duplicate or misclassified Input GST account can therefore be selected and posted to. This violates the acceptance requirement that missing, disabled, duplicated, or incorrectly classified accounts fail closed.

This is a financial-authority defect, not a test-only gap. It must be corrected before commit.

# SETTLEMENT COVERAGE

**ACCURATE.** Existing captured-Payment, provider/merchant, tenant, currency, actual-bank, refund/reversal, prior-consumption, and clearing-availability checks remain in the settlement posting path. Tax evidence does not expand gross settlement coverage.

# IDEMPOTENCY

**ACCURATE STRUCTURALLY.** Tax-bearing posting uses the durable action identity `provider_settlement_posted_with_input_gst:v1`, while duplicate tax-document identity and component-economic identity remain protected. A successful retry converges to the existing event/journal.

# ATOMICITY

**PARTIALLY ACCURATE.** The mutation composes eligibility, journal creation, event identity, settlement state, and tax-consumption metadata inside the existing authoritative mutation boundary. Structural rollback behavior is covered by the established persistence architecture. However, the canonical-account defect must be fixed before the tax-bearing journal can be considered safe to commit.

# CONCURRENCY

**PARTIALLY ACCURATE.** The implementation uses the existing PostgreSQL mutation authority and does not add a process-local lock or second store. Live multi-process contention for the new tax-bearing path was not independently exercised and remains outstanding.

# CORRECTIONS

**ACCURATE.** Posted journals are not rewritten. General GST corrections, credit-note reversal, historical reclassification, TDS, withholding, FX, and nonzero adjustments remain outside scope and fail closed.

# ZERO-TAX COMPATIBILITY

**ACCURATE.** The existing zero-tax settlement path remains ledger-inert with respect to provider tax documents and retains its original bank/5300/1110 journal shape and safeguards.

# REPORTING

**STRUCTURALLY ACCURATE, NOT FULLY LIVE-ACCOUNTING VERIFIED.** The journal lines balance and place fee/GST/bank/clearing values in the intended accounts. PostgreSQL report verification passed. No separate live tax-bearing Trial Balance/P&L/GST fixture was independently exercised in this gate.

# BANKING INERTNESS

**ACCURATE.** No bank statement import, reconciliation match, Banking status, or Banking journal path was added.

# UNSUPPORTED CASES

**ACCURATE.** Missing evidence, missing taxable-fee allocation, fee/component mismatch, nonzero adjustments, withholding, unsupported correction lineage, stale Migration 025 authority, and invalid settlement coverage fail closed.

# BYPASS SWEEP

The inspected production caller path for settlement accounting routes through `postProviderSettlementAccountingLocal` and the existing financial-event/journal authority. No alternate GST posting caller was found. The remaining bypass is inside the canonical account resolver itself: duplicate or semantically incompatible GST account records are not rejected before journal construction.

# TEST QUALITY

The new focused tests assert exact tax-bearing journal lines for CGST/SGST and IGST, balanced totals, missing evidence, taxable-fee mismatch, and zero-tax compatibility. Existing provider-tax tests cover identity, conservation, lineage, tenant isolation, and persistence/reload.

Missing acceptance coverage corresponds to the discovered defect: duplicate Input GST accounts and incorrect Input GST account type/normal-balance mutations are not rejected by the new posting path.

# FOCUSED TESTS

Focused settlement/tax command:

```text
node --test --test-isolation=none --test-concurrency=1 \
  tests/provider-settlement-accounting.test.js \
  tests/provider-tax-document.test.js
```

Result: **33 passed, 0 failed**.

# REGRESSIONS

The relevant cumulative suite completed **127 passed, 0 failed** after the implementation. This does not close the discovered canonical-account defect because the existing suite did not mutate GST account duplication/type/normal-balance authority.

# LINT

`npm run lint` — **PASS**.

# BUILD

`npm run build` — **PASS**.

# POSTGRESQL STATE

`npm run db:verify-state` — **PASS**. PostgreSQL state round-trip verified.

# POSTGRESQL REPORT

`npm run db:verify-reports` — **PASS**. PostgreSQL report totals matched normalized data.

# DIFF CHECK

Targeted `git diff --check` completed without content errors. Only expected Windows LF→CRLF warnings were emitted.

# LIVE POSTGRESQL OUTSTANDING

Live multi-process concurrency and crash-window verification for the new GST-bearing posting path remain outstanding. Structural transaction composition passed inspection and regression testing; it is not equivalent to live contention evidence.

# LIVE PROVIDER OUTSTANDING

Live Razorpay verification remains outstanding for separate taxable-fee and GST evidence, per-settlement allocation, provider corrections, and tax-document lineage.

# REPORT 140 AUDIT

Report 140 is:

- **ACCURATE** on the tax-exclusive fee model, GST reconciliation, journal economics, zero-tax behavior, existing coverage, and scope exclusions.
- **PARTIALLY ACCURATE** on atomicity/concurrency because live multi-process verification remains outstanding.
- **INCOMPLETE** on canonical Input GST account validation because it does not disclose that duplicate/type/normal-balance rejection is not implemented.

# SCOPE LEAKAGE

No unrelated production scope, Banking behavior, provider HTTP behavior, UI, Android, migration, or historical journal mutation was introduced.

# BLOCKERS

One material blocker remains:

**Input GST account authority must be made canonical and fail-closed.** The resolver must reject zero candidates, multiple candidates, inactive/deleted candidates, incompatible account types, incorrect normal balances, wrong account roles, and other semantic conflicts for `2211`, `2212`, and `2213` before creating the journal.

# APPROVED COMMIT FILES

**NONE — CORRECTION REQUIRED.** No candidate file is approved for staging or commit by this acceptance gate.

# REPORT

Report 141 — 3C.65 Independent Final Acceptance.

# STAGING / COMMIT / PUSH

No staging, commit, or push was performed. Reports 137–140 were not modified. The Android modification and unrelated untracked artifacts remain untouched.

# FINAL VERDICT

**CORRECTION REQUIRED — INPUT GST CANONICAL ACCOUNT AUTHORITY IS NOT YET FAIL-CLOSED**

The corrected fee-basis and tax-accounting architecture is otherwise sound, but the GST journal cannot be committed while duplicate or misclassified Input GST accounts can be selected by first-match lookup. The required correction is surgical: harden `2211/2212/2213` account resolution and add adversarial duplicate/type/normal-balance regression coverage, without reopening the fee-basis, settlement, or accounting architecture.
