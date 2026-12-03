# Phase 3C.59 + 3C.59A — PAY-SETTLE-01B Combined Final Acceptance

**Mode:** Read-only adversarial final commit gate  
**Baseline:** `b173acb395af4fffd9840beedc53768408013b15`  
**Verdict:** CORRECTION REQUIRED

## Boundary

`HEAD` and `origin/main` remain at the stated baseline and the staging index is
empty. The implementation candidate is the expected settlement service, Store,
PostgreSQL accounting helper, API boundary, settlement tests, Report 122, and
Report 124. Report 123 remains failed-acceptance history and is excluded.
Android and unrelated workspace artifacts remain outside the candidate.

## Verification

- Focused settlement/evidence/fee suites: **20 passed, 0 failed**.
- Accounting, migration, Payment, PAY-ATOMIC, Allocation, Customer Advance,
  recovery, Banking, and reporting regressions: **80 passed, 0 failed**.
- `npm run lint`: **PASS**.
- `npm run build`: **PASS**.
- `npm run db:verify-state`: **PASS**.
- `npm run db:verify-reports`: **PASS**.
- `git diff --check`: **PASS**, with expected LF/CRLF warnings only.

Live settlement concurrency and live Razorpay verification were not exercised:

**LIVE POSTGRESQL VERIFICATION OUTSTANDING**  
**LIVE RAZORPAY VERIFICATION OUTSTANDING**

## Report 123 blocker 1 — closed

The settlement path now receives the PostgreSQL transaction client and calls
the durable Migration 025 validator inside the authoritative mutation. The
validator locks the business-scoped row and requires the expected migration
version, `completed` status, and current shared chart fingerprint. Missing,
non-completed, wrong-tenant, and stale-fingerprint states fail closed before
the journal or ProviderSettlement status can change.

The simple journal path also no longer creates a missing 1110 account as a
posting side effect; it requires one existing active canonical clearing
authority.

## Report 123 blocker 2 — incomplete

The effective availability calculation currently does:

```text
Payment amount
- completed reversal records
- completed refund records
- posted settlement consumption
```

This is safe only if refund and reversal records are guaranteed to represent
distinct economic reductions. The repository permits both a posted Payment
reversal and a processed customer refund to reference the same Payment, and
the settlement code has no shared economic-event/lineage check or overlap
guard. It independently sums both collections in `store.js` before checking
the link amount.

Therefore the same ₹X reduction can be represented by both authorities and be
subtracted twice, causing a false shortage and making the availability
authority economically ambiguous. The current tests cover a completed reversal
and prior linkage, but do not prove full/partial refund behavior, refund plus
reversal overlap, duplicate economic lineage, or partial settlement
consumption.

This is a financial-authority blocker even though double-counting tends to
understate availability: the system cannot safely establish which clearing
value remains available without distinguishing or rejecting overlapping
reductions.

## Other results

The simple zero-tax journal, 1110/5300/bank tenant checks, tax/TDS/adjustment
inertness, closed-period validation, Banking inertness, transaction wrapper,
and same-settlement retry structure remain consistent with the accepted 3.59
scope. No PAY-ATOMIC, Payment, Allocation, Customer Advance, A/R, GST, TDS,
FX, Banking, UI, or Android redesign was detected.

## Report audits

**Report 122:** PARTIALLY ACCURATE. Its migration and refund/reversal safety
claims required the 3.59A correction and were overstated originally.

**Report 124:** PARTIALLY ACCURATE. Migration validation is correctly closed,
but the report treats independently summed refund and reversal authorities as
safe without proving they cannot describe the same economic reduction.

## Required narrow correction

Keep the journal and Migration 025 design unchanged. Add an explicit economic
lineage/overlap rule for refund and reversal reductions: either prove that the
records are distinct for the Payment, or fail settlement closed when overlap
cannot be established. Add full, partial, pending, duplicate, refund-plus-
reversal, and partial-settlement regression coverage. Do not redesign refunds,
reversals, PAY-ATOMIC, or settlement accounting.

## Commit decision

No files are approved for commit. Report 125 is acceptance evidence only and
must not be included in the implementation commit.
