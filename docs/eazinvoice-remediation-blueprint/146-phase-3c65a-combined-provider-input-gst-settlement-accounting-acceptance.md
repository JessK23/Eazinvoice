# PHASE 3C.65A — Combined Independent Acceptance
# ACCT-PROVIDER-TAX-02 / PAY-SETTLE-01C

## VERDICT

**READY TO COMMIT — ENVIRONMENTAL VERIFICATION LIMITATION RECORDED**

The cumulative 3C.64 + 3C.64B candidate is safe for the present commit boundary. Live multi-process PostgreSQL contention and live provider verification remain operational follow-ups. The complete repository suite also contains one unrelated PostgreSQL DNS failure against the placeholder host `db.example.com`; the relevant accounting/payment subset is green.

## BASELINE AND MODE

- Baseline: `HEAD == origin/main == 9d1e42df597b883fd8e6319435a0e0072a8c515d`
- Mode: read-only adversarial acceptance
- Staging index: empty
- No production code, existing report, migration, configuration, staging, commit, push, deployment, reset, clean, stash, restore, or deletion was performed.

The pre-existing Android modification and unrelated untracked workspace artifacts remain untouched.

## CUMULATIVE CANDIDATE

The complete uncommitted implementation candidate contains:

- `apps/api/src/accounting-service.js`
- `apps/api/src/store.js`
- `tests/provider-settlement-accounting.test.js`
- `tests/provider-tax-document.test.js`
- Report 140 — corrected 3C.64 implementation report
- Report 142 — 3C.64B correction report

Report 141 is the failed acceptance report and is excluded. Reports 136–139, 144, 145, and this Report 146 are also excluded from the implementation commit.

## ORIGINAL BLOCKER — CLOSED

The former first-match Input GST account lookup is removed from the GST-bearing settlement path. The canonical resolver now evaluates all candidates for each code and requires exactly one tenant-owned active canonical account:

| Code | Role | Type | Normal balance |
|---|---|---|---|
| 2211 | `input_cgst` | asset | debit |
| 2212 | `input_sgst` | asset | debit |
| 2213 | `input_igst` | asset | debit |

The resolver also requires `systemAccount === true`. The production posting caller has no alternate GST account lookup. A repository sweep found only the canonical resolver and test assertions for these account codes.

The settlement route validates completed current `AUTH-ACCOUNTING-MIGRATE-01A` and the current chart fingerprint under the PostgreSQL transaction boundary before journal construction. A stale or missing migration authority therefore cannot authorize GST posting.

## FAIL-CLOSED POSTING

The actual posting path was challenged with duplicate, missing, inactive, wrong-role, wrong-type, wrong-normal-balance, and wrong-tenant account mutations. Each rejected before journal creation and left the settlement `not_posted`. The tests assert no additional journal header; the path constructs journal lines only after all authority checks pass.

The stale Migration 025/chart-fingerprint case was also exercised on a GST-bearing settlement and rejected before posting.

## FEE BASIS AND TAXABLE FEE

The candidate preserves the tax-exclusive contract:

```text
netAmount = grossAmount - feeAmount - feeTaxAmount + adjustmentAmount
```

`feeAmount` is the provider-fee expense, while `feeTaxAmount` is separately evidenced Input GST. The supported GST settlement class requires zero adjustments and does not double-subtract GST.

Taxable-fee authority remains explicit. Single-settlement evidence must reconcile the linked taxable fee to the settlement fee; multi-settlement evidence requires explicit per-settlement taxable-fee allocations with exact minor-unit conservation. No taxable fee is inferred from GST arithmetic.

## GST CONSERVATION

CGST, SGST, and IGST are independently reconciled to the settlement tax total and provider document total. Mixed jurisdiction, missing components, duplicate economic identities, under-allocation, over-allocation, conflicting corrections, and one-minor-unit conservation mismatches fail closed. Only applicable nonzero component lines are emitted.

## ACCOUNTING ELIGIBILITY

`evidence_verified` does not authorize posting by itself. Eligibility is derived server-side from verified tenant/provider/merchant/currency-matched evidence, final correction lineage, taxable-fee equality, component conservation, and canonical account authority. Client-supplied accounting status or eligibility claims are not trusted. No alternate production caller bypass was found.

## JOURNAL ECONOMICS

Eligible GST-bearing settlements use:

```text
Dr Actual Bank             netAmount
Dr 5300 Provider Fees      feeAmount
Dr 2211 Input CGST         cgstAmount, when applicable
Dr 2212 Input SGST         sgstAmount, when applicable
Dr 2213 Input IGST         igstAmount, when applicable
Cr 1110 Provider Clearing  grossAmount
```

Focused tests verified exact CGST/SGST and IGST lines and balanced minor-unit totals. The actual-bank destination remains tenant-scoped and cannot be the clearing account.

## SETTLEMENT COVERAGE AND IDEMPOTENCY

Existing captured Payment authority, provider/merchant identity, tenant and currency matching, refund/reversal reductions, prior settlement consumption, clearing availability, and duplicate settlement protection remain in the path. Tax evidence does not increase permitted settlement capacity.

Tax-bearing retries use the durable `provider_settlement_posted_with_input_gst:v1` action identity. Provider tax-document identity, component-economic identity, settlement linkage, persistence/reload, and correction-lineage tests remain passing. No second journal or duplicate GST consumption is created on an identical retry.

## ATOMICITY AND POSTING INERTNESS

Eligibility, canonical account resolution, journal creation, financial-event identity, settlement status, and tax-consumption metadata remain within the existing authoritative mutation boundary. Invalid authority leaves no journal, journal lines, GST consumption, settlement-posted transition, or Banking reconciliation mutation.

Posted journals remain immutable. Unsupported corrections, nonzero adjustments, TDS/withholding, FX, ambiguous fee basis, and incomplete taxable-fee allocation remain ledger-inert.

## ZERO-TAX COMPATIBILITY

Zero-tax PAY-SETTLE-01B remains unchanged:

```text
Dr Actual Bank             netAmount
Dr 5300 Provider Fees      feeAmount
Cr 1110 Provider Clearing  grossAmount
```

Zero-tax settlements do not require a provider tax document or GST account consumption. Existing idempotency, clearing, refund/reversal, Migration 025, and account-semantic safeguards remain passing.

## REPORTING AND BANKING

The accounting journal preserves Provider Clearing, Actual Bank, Provider Fee, and Input GST balances. Existing reporting regressions pass. No Banking statement import, match, unmatch, reconciliation state, A/R, Customer Advance, Invoice, Payment, or Allocation behavior was added or mutated by this package.

## TEST RESULTS

Focused GST settlement and provider tax tests:

- **35 passed, 0 failed, 0 skipped**

Relevant cumulative accounting/payment/settlement/recovery/Banking/reporting subset:

- **164 passed**
- **1 skipped** — explicit live PostgreSQL concurrency test
- **0 failed**

Complete serial repository suite:

- **506 passed**
- **1 skipped** — explicit live PostgreSQL concurrency test
- **1 failed**, unrelated to this candidate: `tests/postgres-document-registry.test.js` could not resolve the configured placeholder host `db.example.com` (`ENOTFOUND`).

Additional verification:

- `npm run lint` — PASS
- `npm run build` — PASS
- `npm run db:verify-state` — PASS
- `npm run db:verify-reports` — PASS
- `git diff --check` — no content errors; only expected Windows LF→CRLF warnings

## OUTSTANDING VERIFICATION

- Live multi-process PostgreSQL contention/crash-window verification for GST-bearing settlement posting.
- Live Razorpay confirmation of taxable-fee and GST evidence behavior.
- Legal/tax-policy confirmation of Input GST eligibility and correction-period treatment.
- The unrelated placeholder-host PostgreSQL document-registry test requires its intended test database configuration.

These limitations do not identify a remaining 3C.64/3C.64B implementation defect.

## APPROVED COMMIT FILES

The exact recommended implementation commit boundary is:

- `apps/api/src/accounting-service.js`
- `apps/api/src/store.js`
- `tests/provider-settlement-accounting.test.js`
- `tests/provider-tax-document.test.js`
- `docs/eazinvoice-remediation-blueprint/140-phase-3c64-corrected-provider-input-gst-settlement-accounting-completion-report.md`
- `docs/eazinvoice-remediation-blueprint/142-phase-3c64b-input-gst-canonical-account-authority-correction-report.md`

Exclude Report 141, Reports 136–139, Reports 144–146, authentication deployment evidence, Android changes, and all unrelated workspace artifacts.

## STAGING / COMMIT / PUSH

No staging, commit, push, or deployment was performed. The candidate is ready for the user-controlled exact-file commit procedure.

## FINAL VERDICT

**READY TO COMMIT**
