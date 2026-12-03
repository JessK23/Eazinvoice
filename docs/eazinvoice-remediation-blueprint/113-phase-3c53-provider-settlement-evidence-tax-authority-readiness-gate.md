# Phase 3C.53 — PAY-SETTLE-EVIDENCE-01
## Provider Settlement Evidence / Fee / Tax Authority Readiness Gate

**Mode:** Read-only architecture / implementation-readiness audit  
**Baseline:** `49f80b98def61a533084b923c056ba39dd771a44`  
**Decision:** **B — BLOCKED — PROVIDER CONTRACT/API DISCOVERY REQUIRED FIRST**

## BASELINE

- Branch: `main`
- `HEAD == origin/main == 49f80b98def61a533084b923c056ba39dd771a44`
- Staging index was empty.
- Report 112 was not modified.
- The Android modification and unrelated/untracked artifacts were left untouched.
- No production code, migration, or existing report was changed by this gate.

## CURRENT SETTLEMENT EVIDENCE

`ProviderSettlement` currently persists provider/business/company/merchant identity, payout identity, gross amount, provider fee, aggregate `feeTaxAmount`, aggregate adjustment, net amount, currency, settlement date, destination account ID, captured-Payment links, fingerprint, and `accountingStatus: "not_posted"`.

It validates arithmetic as:

```text
net = gross - fee - aggregate fee tax + aggregate adjustment
```

It provides useful immutable identity and replay/conflict behavior, but it is evidence-only. No settlement journal is currently produced, and no 1110 or bank balance is changed.

## PROVIDER FEE AUTHORITY

The shared chart has generic `5100` Operating Expense but no dedicated governed provider/gateway-fee role. Reusing `5100` merely because it is technically an expense account would make settlement classification implicit and weaken reporting/auditability.

The future evidence package should introduce a dedicated governed provider-fee expense role only after the exact code is approved from the shared chart authority. It must be runtime/PostgreSQL symmetric, tenant-bootstrapped, system/governed, and included in P&L reporting. This gate does not invent a code.

## GST EVIDENCE

Aggregate `feeTaxAmount` is not sufficient. The future authoritative model should persist immutable components equivalent to:

- `feeCgstAmount`
- `feeSgstAmount`
- `feeIgstAmount`

It should also retain provider GSTIN, business GSTIN, provider/business state or place-of-supply evidence, tax rate, taxable fee amount, provider tax-invoice/reference identity, component type, source type, and evidence reference where supplied.

Journal-posting minimum: explicit, internally consistent tax components and a governed jurisdiction/classification. Compliance evidence may additionally require provider tax invoice and GSTIN fields. Descriptive provider payload details are optional unless needed for audit.

No 50/50 split and no jurisdiction inference from amount or merchant location is permitted.

## EVIDENCE SOURCE / PROVENANCE

The repository contains settlement persistence and validation, but no provider payout/settlement API adapter or documented provider response mapping that supplies tax components, withholding, or typed adjustments. Current callers can supply aggregate fields directly.

Therefore provider-contract/API discovery is required before implementation. The evidence model should be provider-extensible and retain provenance such as `sourceType`, provider evidence ID/reference, payload hash, observed/verified timestamps, credential-version reference, and operator/import identity where applicable. Secrets and raw sensitive payloads must not enter projections or logs.

## ADJUSTMENTS

The current aggregate adjustment is not accounting-deterministic. The future model should use immutable typed components, for example provider correction, rounding, refund/chargeback reference, reserve/hold, reserve release, incentive/rebate, and other provider-specific classes only when their ledger authority is explicitly mapped.

Unknown adjustment types must become `manual_review` and remain ledger-inert. Each supported component needs an explicit sign convention, source reference, and treatment decision. A correction should be represented by a versioned/replacement evidence record, not mutation of accepted settlement economics.

## WITHHOLDING / TDS

Withholding/TDS must not be hidden inside the aggregate adjustment. It requires explicit typed evidence and a governed receivable/withholding authority. Until that authority and provider evidence are established, withholding is unsupported for automatic settlement posting and must force `manual_review`.

## REFUND / CHARGEBACK

Existing Payment refund/reversal authority must remain the source of any customer-money reversal. A settlement adjustment must not recreate a refund journal already posted through that authority.

The evidence model should link any refund/chargeback adjustment to the existing Payment/refund/reversal/provider event identity. Unlinked or duplicate economic effects must be rejected or placed in `manual_review`.

## DESTINATION BANK POLICY

Provider electronic payout settlement should require a genuine tenant-owned active bank account and its explicit ledger mapping. The current persistence layer permits both `bank` and `cash` under `destinationBankAccountId`; that is too broad for deterministic provider payout posting.

The future package should reject cash unless a separately governed provider-cash use case is established, and must reject 1110 clearing, Customer Advance, arbitrary assets, disabled/deleted accounts, wrong-tenant accounts, incompatible currencies, and unresolved ledger mappings.

## CURRENCY

The current repository has no authoritative FX settlement model. Future automatic settlement must require Payment currency, settlement currency, and destination bank currency/base currency to match. Unsupported FX must fail closed or enter `manual_review`; no implicit conversion is allowed.

## IMMUTABILITY

Once accepted, provider, merchant, payout ID, gross, fee, tax components, typed adjustments, withholding, net, currency, settlement date, Payment links, destination bank, and tax references must be immutable. Corrections require a provider correction/version record or manual-review workflow and must preserve the original evidence.

## MANUAL REVIEW

The following must remain ledger-inert and enter `manual_review`:

- unknown or inconsistent GST split;
- unknown adjustment or withholding type;
- invalid arithmetic or rounding beyond tolerance;
- invalid bank destination or unsupported currency/FX;
- provider evidence conflict;
- duplicate payout with conflicting economics;
- Payment-link mismatch or duplicate economic effect;
- unresolved accounting migration authority;
- refund/chargeback without deterministic existing financial lineage.

Browser input must never set accounting readiness or tax classification.

## LIFECYCLE

Keep provider evidence state separate from accounting posting state. A suitable future lifecycle is:

```text
evidence_pending → evidence_verified → accounting_ready → posted
                         ↘ manual_review / rejected
```

Existing `accountingStatus: not_posted` remains inert until evidence is complete. PAY-SETTLE-01B should consume only `accounting_ready` evidence.

## PERSISTENCE

The smallest safe implementation is a backward-compatible extension of settlement evidence plus normalized child records for repeated typed tax and adjustment components, for example `ProviderSettlementTaxComponent` and `ProviderSettlementAdjustment`.

The structures need tenant scoping, immutable provider/source identity, uniqueness, foreign-key lineage to the settlement, replay-safe persistence, PostgreSQL collection support, and a migration. Evidence provenance should be stored as non-secret metadata. No journal or 1110 mutation belongs in this package.

## BACKWARD COMPATIBILITY

Existing settlements containing only aggregate fee tax and aggregate adjustment must not receive manufactured GST splits or guessed adjustment classifications. They should remain evidence-only, `evidence_pending`, or `manual_review` unless independently deterministic under the finalized authority rules. Their historical economic evidence must not be rewritten.

## ARITHMETIC

The future model should use explicit minor-unit signs:

```text
gross - provider fee - fee GST + classified credits
      - classified deductions/withholding = net
```

Every component must identify whether it increases or decreases net payout. `feeTaxAmount` must equal CGST + SGST + IGST within an explicit minor-unit tolerance. CGST and IGST cannot both be positive; intra-state CGST/SGST must satisfy the governed equality rule; malformed or contradictory evidence must fail closed. Unknown deductions cannot be treated as a generic adjustment.

## PAY-SETTLE-01B INPUT CONTRACT

Settlement journal posting should accept only a tenant-scoped, provider-verified, accounting-ready settlement with:

- authoritative clearing gross;
- actual-bank net and validated bank destination;
- governed provider-fee expense authority;
- explicit GST components and jurisdiction evidence;
- typed, signed adjustments and withholding;
- supported currency;
- valid, non-overlapping captured-Payment links;
- completed accounting-authority migration;
- immutable provenance and arithmetic consistency.

The journal layer must not infer any economic meaning.

## SECURITY

The browser cannot supply tax split, accounting classification, evidence verification, or posting authority. Provider credential resolution remains server-side. Tenant and merchant lineage remain enforced. Evidence corrections are audited, and secrets/raw sensitive provider payloads remain out of public projections and logs.

## TESTS

Executed during this gate:

- Accounting/payment/settlement focused suite: **44/44 passed**
- API/accounting/banking regression suite: **175/175 passed**
- `npm run lint`: **PASS**
- `npm run build`: **PASS**
- `npm run db:verify-state`: **PASS**
- `npm run db:verify-reports`: **PASS**
- `git diff --check`: **PASS**

These results confirm the current evidence-only settlement boundary and accounting alignment. They do not prove the future evidence-authority implementation or settlement journal.

## LIVE POSTGRESQL

**UNVERIFIED — ENVIRONMENTAL.** `psql.exe` remains unavailable, so migration 025 has not been live-applied. Report 112 remains unchanged and retains this limitation.

## BLOCKERS

1. The repository lacks a provider payout API/evidence contract supplying authoritative tax components and typed adjustments.
2. No dedicated governed provider-fee expense authority has been selected.
3. Aggregate fee tax cannot determine CGST/SGST/IGST.
4. Withholding/TDS and adjustment ledger semantics are not authoritative.
5. Provider payout destination policy must be narrowed to bank-only unless a governed cash case is established.

## SELECTED NEXT PACKAGE

The intended implementation boundary is:

**PAY-SETTLE-EVIDENCE-01A — Provider Settlement Accounting Evidence Authority**

However, decision B means it must not begin until provider/API contract discovery establishes the source and shape of fee-tax components, tax jurisdiction, typed adjustments, and withholding evidence. The package must remain evidence/provenance/state authority only; settlement journals, movement of 1110, bank posting, and Banking reconciliation remain forbidden.

## FILES CHANGED

Only this new report was created:

- `docs/eazinvoice-remediation-blueprint/113-phase-3c53-provider-settlement-evidence-tax-authority-readiness-gate.md`

Report 112 and all production files remain unchanged.

## STAGING / COMMIT / PUSH

Nothing was staged, committed, or pushed.

## REPORT

This report records the 3C.53 design/readiness result and does not authorize settlement-journal implementation.

## FINAL VERDICT

**B — BLOCKED — PROVIDER CONTRACT/API DISCOVERY REQUIRED FIRST.**

