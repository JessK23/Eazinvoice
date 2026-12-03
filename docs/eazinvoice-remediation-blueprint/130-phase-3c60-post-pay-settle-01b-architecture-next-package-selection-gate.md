# PHASE 3.60 — POST-PAY-SETTLE-01B ARCHITECTURE / NEXT-PACKAGE SELECTION GATE

## PHASE

3C.60 — Post-PAY-SETTLE-01B Architecture / Next-Package Selection Gate

## BASELINE

`HEAD == origin/main == e13174f323bc01dc1da9008b87b4a59b271a85ea` on `main`.

## CURRENT END-TO-END ACCOUNTING CHAIN

The accepted chain is structurally:

`Invoice → A/R → Payment → Customer Advance → Allocation/A/R → 1110 Provider Clearing → Provider Settlement → Actual Bank`

The remaining explicit boundary is:

`Actual Bank ledger → imported bank statement → settlement-aware reconciliation`

GST-bearing provider settlements remain intentionally blocked before ledger posting.

## GST/TAX READINESS

The canonical chart already contains 2211 Input CGST, 2212 Input SGST, and 2213 Input IGST as Asset/Debit accounts. Existing purchase-side accounting posts supplier-bill tax into those accounts, and the India compliance service derives jurisdiction/place-of-supply, stores transaction tax snapshots, generates purchase registers, and reconciles the registers to 2211/2212/2213.

That authority is reusable for account semantics, split-tax posting, reporting, period validation, and credit-note/vendor-credit corrections. It is not yet sufficient for Razorpay provider fees: there is no provider tax-document identity/evidence authority that binds a tax invoice or governed tax document to a specific ProviderSettlement, merchant, fee base, tax component, jurisdiction, and accounting period. There is also no provider-specific duplicate Input GST event identity or reversal lifecycle. Aggregate fee tax must therefore remain blocked rather than inferred or split.

## BANKING/RECONCILIATION READINESS

Banking has statement import, immutable fingerprints, candidate matching, exact amount/date/reference rules, duplicate-match protection, partial matching support, unmatch lifecycle, tenant scoping, and reconciliation summaries. Settlement posting already records the destination bank, provider settlement identity, journal identity, net amount, and gross/fee arithmetic.

However, `bank-reconciliation-service.js` currently builds internal bank transactions from an allow-list that excludes `provider_settlement`, and its source-record/reference resolver has no provider-settlement branch. Therefore the settlement journal is in the actual bank ledger but is not yet a first-class reconciliation candidate with provider payout/UTR identity. Banking linkage is a real later package, not already complete. It must handle net payout references, date tolerance, duplicate matches, partial/batched deposits, immutable statement lines, and one reconciliation match per economic source.

## ADJUSTMENT/TDS READINESS

Settlement adjustments, withholding/TDS, FX, and ambiguous provider evidence are correctly ledger-inert today. Existing vendor TDS authority is transaction/vendor-bill oriented and does not establish provider-payout withholding semantics. A separate governed authority is required before those classes can post; it is not the smallest next package for the present simple settlement chain.

## LIVE VERIFICATION STATUS

- Structurally verified: accepted settlement transaction boundary, account authority, clearing lineage, and existing GST/Banking service boundaries.
- Test verified: relevant accounting, payment, settlement, Banking, migration, reporting, and compliance regressions passed.
- Live PostgreSQL verified: outstanding.
- Live PostgreSQL concurrency verified: outstanding.
- Live Razorpay verified: outstanding.

## ARCHITECTURAL GAPS

1. Provider GST tax-document evidence is not a durable accounting authority. A provider payout may contain aggregate fee tax or no tax document; EazInvoice cannot safely derive CGST/SGST/IGST from that alone.
2. Provider-tax duplicate identity, source evidence, period, jurisdiction, place of supply, and reversal/credit-note treatment are not yet modeled.
3. Provider settlement journals are not yet exposed to Banking as settlement-specific internal transactions, despite already having the destination bank and journal identity.
4. Adjustment/withholding/FX posting authorities remain intentionally absent and should stay blocked.

## CANDIDATE PACKAGE COMPARISON

| Candidate | Assessment | Decision |
|---|---|---|
| A. Provider tax-document / Input GST authority | Directly closes the only currently blocked tax-bearing settlement class and can reuse canonical 2211/2212/2213 plus existing compliance/reporting primitives. | Selected next |
| B. Settlement-to-Banking linkage | Genuine gap: the Banking internal-source allow-list currently excludes `provider_settlement`. It can be built independently after the tax authority, without allowing reconciliation to post accounting. | Next after A |
| C. Settlement adjustment/withholding authority | Requires separate semantics, evidence, accounts, and jurisdiction rules. Not needed for the narrow simple class. | Defer |
| D. Live PostgreSQL/concurrency verification | Operational evidence required before production confidence, but not a repository implementation package and does not resolve the missing accounting authority. | Run as verification, not next package |
| E. Live Razorpay settlement integration | Required for live rollout, but current provider evidence adapter and recovery architecture are sufficient for a provider-neutral implementation; live API work must not be invented from undocumented contracts. | Defer to operational verification |
| F. Smaller prerequisite | No smaller prerequisite was found for the selected GST authority. Existing chart, migration, period, and purchase GST authorities can be reused. | None required |

## SELECTED NEXT PACKAGE

**ACCT-PROVIDER-TAX-01 — Provider Tax-Document / Input GST Evidence Authority**

## RATIONALE

The simple settlement journal is now safe and committed. The next accounting authority gap is the absence of authoritative provider tax-document evidence for fee GST. Building Banking first would improve operational matching for already-posted zero-tax settlements but would leave the principal blocked accounting class unresolved and would not justify posting Input GST. The selected package is therefore the smallest accounting prerequisite that extends the settlement model without changing the accepted simple-settlement journal.

## ALLOWED IMPLEMENTATION BOUNDARY

- Add a provider-neutral, tenant-scoped tax-document/evidence record linked immutably to one ProviderSettlement and merchant/provider identity.
- Preserve authoritative source provenance, document identity, document date, taxable fee base, explicit CGST/SGST/IGST components, currency, jurisdiction/place-of-supply evidence, and accounting-period candidate.
- Add deterministic duplicate identity/fingerprint and conflict detection.
- Reuse canonical 2211/2212/2213 definitions and existing tax classification/reporting primitives.
- Add lifecycle states such as evidence-pending, verified, manual-review, reversed, and rejected only where the repository’s existing status conventions support them.
- Keep the authority ledger-inert until a later settlement-accounting package explicitly consumes verified evidence.
- Add persistence, tenant isolation, and tests for reload/idempotency/conflict behavior.

## FORBIDDEN SCOPE

Do not modify the accepted zero-tax settlement posting, 1110/5300 authorities, PAY-ATOMIC, Payment, Allocation, Customer Advance, Invoice/A/R, Bank statement import, reconciliation matching, Razorpay HTTP integration, TDS/withholding, FX, unsupported adjustments, notifications, UI, or automatic tax inference. Do not split aggregate tax 50/50 or treat `evidence_verified` as permission to post a journal.

## TEST PLAN

Cover canonical 2211/2212/2213 selection; explicit intra/inter-state evidence; missing/ambiguous jurisdiction; missing tax document; aggregate tax without authoritative components; exact duplicate replay; same identity with changed payload; cross-business/merchant mismatch; settlement mismatch; currency/date/period handling; tax-document reversal/credit evidence; PostgreSQL persistence/reload; migration fingerprint interaction; no journal/account mutation; and idempotent manual-review behavior. Re-run settlement, accounting, GST, payment, Banking, reporting, migration, lint, build, state, and report verification suites.

## REMAINING CORE ACCOUNTING ROADMAP

1. `ACCT-PROVIDER-TAX-01` — provider tax-document/Input GST evidence authority.
2. Settlement tax accounting extension — consume only verified explicit tax components and post 2211/2212/2213 atomically with the settlement journal.
3. Settlement-to-Banking linkage — expose provider settlements as immutable internal bank transactions and add settlement/UTR-aware reconciliation without creating accounting effects.
4. Adjustment/withholding/FX authority, only if product scope requires those classes.
5. Full accounting closure gate across Invoice → A/R → receipt → Customer Advance → allocation → clearing → settlement → actual bank → reconciliation → GST/Trial Balance/Balance Sheet/P&L.

Product/UI work remains separate from this accounting roadmap.

## FILES CHANGED

Only this architecture report was created:

`docs/eazinvoice-remediation-blueprint/130-phase-3c60-post-pay-settle-01b-architecture-next-package-selection-gate.md`

No production or test implementation files were modified.

## STAGING / COMMIT / PUSH

Not performed. The staging index was empty before and after analysis. Android and unrelated untracked workspace artifacts remain untouched.

## REPORT

Report 130 — Post-PAY-SETTLE-01B Architecture / Next-Package Selection Gate.

## FINAL VERDICT

**READY FOR ACCT-PROVIDER-TAX-01 ARCHITECTURE-CONSTRAINED IMPLEMENTATION**

The repository evidence supports a narrow provider tax-document/Input GST authority package next. Existing simple settlement remains accepted and unchanged; Banking linkage is the following package, not silently assumed complete.
