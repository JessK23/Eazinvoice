# PHASE: 3C.62 — ACCT-PROVIDER-TAX-01 INDEPENDENT FINAL ACCEPTANCE

## BASELINE

`HEAD == origin/main == e13174f323bc01dc1da9008b87b4a59b271a85ea`.

## DIFF BOUNDARY

The frozen 3C.61 candidate is:

- `apps/api/src/store.js`
- `apps/api/src/index.js`
- `apps/api/src/postgres-state.js`
- `tests/provider-tax-document.test.js`
- Report 131

No staging was present. This acceptance report is excluded from the candidate.

## TRUST BOUNDARY

Authenticated user submission routes through workspace access and cannot force `verified`, `accounting_ready`, `posted`, tax authority, or accounting status. The Store ignores those caller declarations and creates pending/manual-review evidence. The system path requires an explicit trusted-evidence flag and still validates the payload. No browser route was found that exposes the system path.

## DOCUMENT IDENTITY

Identity is tenant/business + provider + merchant account + provider tax-document ID + document version. Identical replay converges, while changed economics, currency, provider identity, merchant identity, jurisdiction, linkage, or provenance changes the fingerprint and fails closed. Document date and period participate in the fingerprint rather than mutable display labels.

## GST COMPONENT AUTHORITY

Explicit taxable-fee, CGST, SGST, IGST, total-tax, document-total, and currency fields are validated in minor-unit arithmetic. Aggregate-only tax, negative values, component mismatch, mixed IGST with CGST/SGST, incomplete intra-state components, unsupported currency, and fee-coverage mismatch remain blocked/manual-review. No geographic or percentage inference occurs. Zero-tax evidence remains supported and ledger-inert.

## PROVIDER TAX IDENTITY

Provider and merchant identity are part of the immutable document identity and settlement-link validation. Tax-bearing trusted evidence requires an explicit provider tax identity. No display-name inference or Razorpay-specific generic model coupling was found.

## JURISDICTION AUTHORITY

Jurisdiction/place-of-supply is preserved only from supplied evidence with a source reference. Tax-bearing evidence without country, place of supply, or source reference is manual-review. Addresses are not silently converted into tax authority.

## SETTLEMENT/FEE LINKAGE

The implementation supports one tax document to multiple same-business/provider/merchant/currency settlements, with explicit fee amounts bounded by each settlement fee. Duplicate links, nonexistent links, cross-tenant links, wrong provider/merchant, currency mismatch, and taxable fee exceeding linked fees fail closed.

The linkage does not, however, prevent two different tax-document identities from claiming the same settlement fee amount. This contributes to the duplicate-GST blocker below.

## DUPLICATE GST PREVENTION

**BLOCKER 1 — CORRECTION REQUIRED.** Replay protection is strong for one document identity, but the model has no immutable component-level authority such as business/provider/merchant + provider tax document + component identity + accounting action/version tied to the underlying fee allocation. A second tax document ID or version can link the same settlement fee and explicit tax economics. A future GST consumer could therefore recognize the same provider fee tax twice while each document individually passes validation. This is a material future accounting-integrity gap.

## CORRECTION/CREDIT-NOTE LINEAGE

Prior evidence is immutable and replacements use `supersedesId`/`correctionType`; missing, cross-tenant, cross-provider, and cross-merchant predecessors fail closed. Because a predecessor is required to exist, normal creation is forward-only and does not create a simple backward cycle.

**BLOCKER 2 — CORRECTION REQUIRED.** The implementation permits multiple replacement/correction documents to supersede the same predecessor. It does not enforce one authoritative successor, an explicit supersession state, or a conflict/manual-review state for competing successors. Future GST reversal/recognition would not be able to deterministically select the valid correction without guessing.

## DATE/PERIOD AUTHORITY

Document date, explicit tax period, and received timestamp are preserved and fingerprinted. Recognition period is not selected in this phase. Replay with changed date/period conflicts with the immutable identity.

## TENANT ISOLATION

Business scope is derived from authenticated workspace access. Settlement links, provider/merchant identity, correction lineage, and retrieval are tenant-scoped. Cross-tenant linkage and retrieval were rejected in focused testing.

## PERSISTENCE/RECONSTRUCTION

`providerTaxDocuments` is included in state collections, counters, generic indexed PostgreSQL persistence, snapshots, and reconstruction. Replay, linkage, provenance, and correction records survive in-memory reconstruction. Live PostgreSQL execution was not performed.

## CONCURRENCY

The mutation uses the existing authoritative persistence adapter boundary, so structural transaction serialization is available. The repository has no explicit database uniqueness constraint for tax-document component identity or successor lineage, and live multi-process execution was not performed. The two blockers must be corrected before concurrency can be considered sufficient for future GST authority.

## LEGACY COMPATIBILITY

Existing ProviderSettlement records are unchanged. Aggregate `feeTaxAmount` is not converted into tax documents. Legacy GST-bearing settlements remain blocked from settlement accounting.

## ACCOUNTING INERTNESS

Focused tests compare state before and after trusted creation and prove no journals, financial events, Input GST balances, 1110/5300 movement, bank movement, A/R, Customer Advance, Invoice, Payment, Allocation, or settlement accounting-status promotion.

## BANKING INERTNESS

No bank statements, statement lines, matches, reconciliation status, internal-bank transactions, or bank-ledger postings are created.

## PAY-SETTLE-01B COMPATIBILITY

The accepted zero-tax settlement economics remain unchanged: Dr actual Bank net, Dr 5300 fee, Cr 1110 gross. Tax evidence does not authorize settlement GST posting, and tax-bearing settlements remain blocked.

## PURCHASE GST REUSE

Canonical 2211/2212/2213 account semantics and existing purchase GST snapshots/registers are reusable concepts, but provider tax documents remain a separate evidence authority. No purchase record is reused as provider evidence and no duplicate Input GST posting path was introduced.

## CALLER/BYPASS SWEEP

All repository references to `providerTaxDocuments` and provider tax creation resolve to the Store methods, authenticated submission/query methods, or the explicit system method used by tests. No alternate delete, update, verification, posting, or accounting-promotion route was found. The exposed system method is not an HTTP/browser route, but its callers should remain restricted to trusted server/provider adapters.

## LIFECYCLE SAFETY

There is no public deletion or reactivation route, and records are append-only through the current API. Replay under the same identity is idempotent. Rejected evidence cannot be corrected under the current implementation because correction checks the predecessor but does not expose a general status mutation. Multiple successors remain possible, which is Blocker 2.

## TEST QUALITY

The focused suite genuinely covers trust forgery, explicit GST components, replay/conflict, cross-tenant linkage, correction lineage, persistence reconstruction, fee bounds, and accounting/Banking inertness. It does not prove component identity uniqueness across distinct documents or competing successor rejection; those are the material gaps identified above.

## FOCUSED TESTS

`tests/provider-tax-document.test.js`: **12 passed, 0 failed**.

## REGRESSIONS

Relevant settlement, provider evidence, provider fee, migration, accounting ownership, Customer Advance, Payment Allocation, PAY-ATOMIC, Payment identity, recovery, Banking, API, and reporting suites: **288 passed, 0 failed**.

## LINT

PASS — `npm run lint`.

## BUILD

PASS — `npm run build`.

## POSTGRESQL STATE VERIFICATION

PASS — `npm run db:verify-state`.

## POSTGRESQL REPORT VERIFICATION

PASS — `npm run db:verify-reports`.

## DIFF CHECK

PASS — `git diff --check`; only expected Windows line-ending warnings were emitted.

## LIVE POSTGRESQL

LIVE POSTGRESQL VERIFICATION OUTSTANDING

## LIVE POSTGRESQL CONCURRENCY

LIVE POSTGRESQL CONCURRENCY VERIFICATION OUTSTANDING

## LIVE PROVIDER

LIVE RAZORPAY/PROVIDER VERIFICATION OUTSTANDING

## REPORT 131 AUDIT

Report 131’s trust-boundary, explicit-component, linkage, persistence, and ledger-inert claims are substantially supported. Its claim that the foundation is ready for final acceptance is appropriate, but the independent audit found the component-level duplicate-prevention and competing-successor gaps described above.

## SCOPE LEAKAGE

No implementation scope leakage was found. Reports 130 and earlier, Android, settlement GST journals, Banking reconciliation, TDS, FX, adjustments, PAY-ATOMIC, Payment, Allocation, UI, and unrelated workspace artifacts were not modified.

## BLOCKERS

1. **Duplicate future Input GST identity is incomplete.** Distinct tax-document identities can claim the same settlement fee/component economics; there is no component-level uniqueness/claim authority.
2. **Correction successor lineage is ambiguous.** Multiple documents can supersede one predecessor, so future GST reversal/recognition cannot deterministically select one successor.

Narrow correction required: add immutable component/economic-claim identity and enforce deterministic correction successor conflict handling. Do not implement GST journals in the correction.

## APPROVED COMMIT FILES

None. The candidate is not approved for commit until both blockers are corrected and re-accepted.

## REPORT

Report 132 — ACCT-PROVIDER-TAX-01 Independent Final Acceptance.

## STAGING / COMMIT / PUSH

Not performed. The staging index remains empty; production code and Report 131 were not modified.

## FINAL VERDICT

**B — CORRECTION REQUIRED**
