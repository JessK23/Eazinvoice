# Phase 3C.56 — Post-Settlement-Evidence Architecture / Next-Package Selection Gate

**Mode:** Read-only architecture discovery and next-package selection  
**Baseline:** `c4f12ea43af438deebdf0ef429000383d1786277`  
**Branch:** `main`  
**Scope:** Provider settlement evidence → settlement accounting → actual bank → Banking reconciliation

## Verdict

**READY FOR ACCT-PROVIDER-FEE-01 — Provider Fee Accounting Authority**

The repository is structurally ready to define settlement posting, but it is not yet safe to implement `PAY-SETTLE-01B` because no governed provider-fee account authority exists. The current chart contains generic `5100 Operating Expense`; using it for Razorpay fees would create an ungoverned accounting meaning.

GST and tax-document evidence remain a separate limitation. They should not block the future clearing-to-bank movement if settlement posting is explicitly designed to post only authoritative components and leave unresolved tax/adjustment cases ledger-inert or manual-review. They do, however, block Input GST recognition.

## Current payment and settlement chain

```text
Invoice
→ credit-adjusted A/R
→ PaymentRequest / Pay Now
→ verified provider Payment
→ Payment
→ Customer Advance
→ Allocation
→ A/R reduction
→ Provider Clearing 1110
→ ProviderSettlement evidence
→ future actual-bank settlement journal
→ later bank-statement reconciliation
```

The captured-payment side is authoritative and operationally complete. The settlement side currently stops at immutable, ledger-inert `ProviderSettlement` evidence.

## Authority matrix

| Domain | Current authority | Evidence source | Persistence | Accounting effect | Ready? | Blocker |
|---|---|---|---|---|---|---|
| Captured Payment | Payment/PAY-ATOMIC | verified provider evidence | authoritative state/PostgreSQL | Dr 1110 / Cr 2110 | Yes | live PostgreSQL verification outstanding |
| Customer Advance | Accounting service | canonical receipt | journals/state/PostgreSQL | Customer Advance liability | Yes | none structurally |
| Allocation/A/R | Allocation + Accounting | canonical Payment/Invoice | transactional state/PostgreSQL | Dr 2110 / Cr 1100 | Yes | none structurally |
| Settlement identity | ProviderSettlement | provider settlement evidence | state collection/counter/PostgreSQL path | none | Yes | live reload verification outstanding |
| Gross/net/fee evidence | 3C.55 adapter | normalized provider evidence | ProviderSettlement | none | Evidence only | provider contract limits remain |
| Provider fee account | none governed | none | chart has only generic 5100 | none | No | ACCT-PROVIDER-FEE-01 |
| GST on provider fee | no provider tax-document authority | explicit components only when supplied | evidence only | none | No | tax-document/GST authority |
| Actual bank destination | tenant bank ledger mapping | server-validated destination | bank account + ledger account | none yet | Structurally yes | settlement journal not implemented |
| Settlement journal | none | none | none | none | No | fee authority and posting package |
| Bank reconciliation | Banking authority | imported statement | Banking state | no automatic settlement match | Later | separate linkage package |

## 1110 clearing semantics

Existing receipt accounting is:

```text
Dr 1110 Provider Clearing
Cr 2110 Customer Advances
```

Allocation is:

```text
Dr 2110 Customer Advances
Cr 1100 Accounts Receivable
```

For a fully evidenced, straightforward payout, the future settlement journal should conceptually be:

```text
Dr actual tenant bank                 net amount
Dr governed provider-fee expense      fee excluding recoverable GST
Dr governed Input GST                 only authoritative GST components
Dr/Cr explicitly classified items      only supported adjustments
Cr 1110 Provider Clearing              gross amount
```

This is not implemented by 3C.56. The current repository can support the 1110 clearing concept, but cannot safely resolve the provider-fee debit to a governed account.

## Provider fee authority

The canonical chart contains:

- `1110` — Bank / Payment Clearing, role `bank_clearing`;
- `2110` — Customer Advances;
- `2211–2213` — Input GST roles;
- `5100` — generic Operating Expense, role `operating_expense`.

There is no provider/payment-gateway fee role. `5100` must not be silently reused because it loses the distinction between gateway charges and ordinary operating costs and gives reporting no governed provider-fee dimension.

The selected prerequisite should define a dedicated semantic role, for example `provider_fee_expense`, as an expense account with a debit normal balance. The implementation must decide whether the account is a canonical system-managed account or a governed business mapping. The safer immediate model is a canonical role with deterministic resolution and migration/manual-review handling for ambiguous existing charts. The package must preserve account identities and posted journals and must not rewrite historical economics.

## GST and tax-document authority

3C.55 can retain explicit CGST/SGST/IGST components and provenance, but the repository does not establish a trustworthy standard Razorpay merchant tax-document contract. The following are therefore not currently authoritative as a complete GST posting basis:

- aggregate fee tax without components;
- an inferred 50/50 CGST/SGST split;
- a fee amount alone;
- an unverified provider GSTIN or place of supply;
- a net amount from which tax is back-calculated.

Input GST should be posted only when the evidence includes a verified tax-document identity, taxable fee, explicit components, provider/business jurisdiction evidence, date, currency, and finality. Until then, the settlement path should either remain ledger-inert/manual-review or use an explicitly approved fee treatment that does not claim Input GST. This is why fee authority is the smallest next package: it removes the immediate account-semantic blocker without inventing GST evidence.

## Tax-document authority

No trustworthy provider tax-document authority is present. Future evidence may come from a verified provider endpoint, authenticated report, tax-invoice import, or administrator-assisted import with server verification and immutable provenance. No undocumented Razorpay API contract should be implemented as part of the fee-account package.

## Adjustments

3C.55 recognizes typed evidence categories but does not post them. Safe accounting classification is limited to an explicitly governed type with provider reference, source evidence, signed amount, currency, and an idempotent settlement action. Refunds and chargebacks must continue to use their existing Payment/refund authorities; settlement evidence must not create duplicate reversal effects.

Unknown adjustments, opaque aggregate adjustments, reserves/holds without release semantics, penalties without authority, and unclassified withholding remain `manual_review` and ledger-inert.

## Withholding / TDS

Current evidence is insufficient for TDS accounting. Net-versus-gross differences must not be inferred as withholding. A later TDS package would require an authoritative classification and a governed TDS receivable/liability account; it is not required for the selected immediate prerequisite.

## Destination bank

3C.55 validates an active tenant-owned bank account, active tenant ledger mapping, bank-only type, currency compatibility at the settlement boundary, and rejects `1110`/`bank_clearing` as the destination. Cash and cross-tenant/inactive/missing mappings fail closed. This is sufficient as a destination authority for later settlement posting, subject to the future package revalidating the mapping inside its transaction.

## Settlement accounting identity and concurrency

The future journal identity must be separate from the evidence identity and include at least:

```text
business + provider + merchantAccountId + providerSettlementId + accountingAction + accountingVersion
```

Posting must be an authoritative PostgreSQL mutation with a settlement lock and a uniqueness constraint or equivalent idempotency authority. It must converge when a journal commits but status update fails, reject a second concurrent worker, and never post after evidence becomes manual-review. The fee-authority package should define the account-resolution contract; `PAY-SETTLE-01B` must implement the actual lock/journal transaction.

## Migration 025

Migration 025 establishes the accounting authority structurally and preserves historical journals. Settlement posting should require a canonical completed mapping for the affected business and fail closed for `manual_review` or ambiguous legacy states. Live migration execution remains environmental verification, not a reason to redesign the chart or invent a second authority.

## Reporting and Banking boundaries

Future settlement posting should:

- reduce `1110` by the gross settlement amount;
- increase the actual bank ledger by the net amount;
- recognize only governed provider-fee expense and authoritative tax/adjustment components;
- leave Payment, Allocation, Customer Advance, A/R, Invoice, and PaymentRequest unchanged.

Trial Balance, Balance Sheet, P&L, GST, and Banking reports must reconcile to those journal lines. Posting must not mark a bank statement line reconciled. The later Banking package will link:

```text
ProviderSettlement → settlement journal → actual bank ledger
→ imported bank statement line → reconciliation match
```

## Evidence sufficiency classification

| Field | Classification |
|---|---|
| provider settlement ID | authoritative identity, subject to verified source |
| provider / merchant / business | authoritative scoped identity |
| gross / net / fee | supported evidence; accounting use requires verified provenance |
| taxable fee | supported only when explicitly supplied and evidenced |
| aggregate tax | supported evidence, not sufficient for GST posting |
| CGST/SGST/IGST | supported only when explicit and source-verified |
| tax document | unsupported as a complete authority today |
| adjustments | supported typed evidence; unknown types manual review |
| withholding | unsupported for accounting; retained unverified |
| linked Payments | server-validated authoritative linkage |
| destination bank | server-validated tenant mapping |
| currency | required and validated; no FX authority |
| payout/settlement date | supported evidence, subject to source verification |
| evidence hash/source | provenance authority |
| credential version | recovery/provenance authority |
| evidence finality | not sufficient for accounting without provider contract/tax authority |

## Legacy settlements

Records created before 3C.55 remain readable by identity and economics, but missing provenance is `evidence_pending`. Aggregate tax and opaque adjustments must not be promoted into GST or adjustment journals. They require evidence enrichment or manual review and remain ledger-inert unless a future governed process explicitly verifies them.

## Provider contract

The repository can safely operate on verified/imported normalized evidence without implementing a live Razorpay settlement API. The trust boundary is the server-side adapter: authenticated/imported evidence, provenance, credential version, immutable identity, and fail-closed validation. Unsupported standard merchant settlement endpoints, UTR semantics, tax-invoice contracts, and typed adjustment contracts remain unverified.

## Security and operator authority

Browser/client input must never select accounting readiness, accounts, gross/net, fee, GST, adjustment type, withholding, destination validity, or posting completion. Operators may confirm an allowed mapping or submit evidence for review, but may not manufacture provider financial evidence or bypass provenance.

## Failure matrix

| Case | Result |
|---|---|
| canonical simple settlement | BLOCK until fee authority and posting transaction exist |
| missing fee authority | BLOCK |
| missing tax document | BLOCK GST; settlement may be separately postable only under explicit future policy |
| aggregate tax only | MANUAL REVIEW / ledger-inert |
| explicit GST components | BLOCK until tax-document/finality authority is verified |
| unknown adjustment | MANUAL REVIEW |
| known refund/chargeback | BLOCK unless linked to existing reversal authority; otherwise NO-OP |
| duplicate refund effect | BLOCK / NO-OP on existing accounting identity |
| withholding/TDS | MANUAL REVIEW |
| invalid, cash, cross-tenant, or 1110 destination | BLOCK |
| currency mismatch / unsupported FX | BLOCK |
| duplicate settlement | NO-OP idempotent replay |
| conflicting replay | BLOCK |
| concurrent posting | RETRY under PostgreSQL settlement/journal lock |
| crash before journal | RETRY |
| crash after journal before status | RETRY → discover journal identity → NO-OP journal, finalize status |
| migration manual_review | BLOCK |
| legacy aggregate settlement | MANUAL REVIEW / ledger-inert |
| evidence replacement | BLOCK unless immutable new evidence version/action is authorized |
| closed accounting period | BLOCK / manual period policy |
| already reconciled bank history | BLOCK; never silently duplicate bank effect |
| wrong tenant | BLOCK |
| restored backup/replay | NO-OP by immutable journal identity or manual review on conflict |

## Minimum future settlement-accounting test plan

`PAY-SETTLE-01B` must test exact double-entry economics, 1110 reduction, net-bank increase, governed fee account, explicit GST behavior, unknown adjustments, withholding, tenant/currency isolation, legacy blocking, duplicate/conflicting replay, concurrent workers, both crash windows, closed periods, migration state, Payment/Allocation/A/R/Customer Advance/Invoice/PaymentRequest immutability, reporting invariants, and unchanged Banking reconciliation state.

## Current verification

The relevant serial suite remains **132 total, 131 passed, 1 skipped, 0 failed**. The skipped case is live PostgreSQL concurrency. Lint, build, PostgreSQL state verification, PostgreSQL report verification, and diff checks pass from the 3C.55 acceptance run. No production code was changed during this gate.

## Selected package

### ACCT-PROVIDER-FEE-01 — Provider Fee Accounting Authority

**Purpose:** Establish one governed semantic account role and resolution authority for provider/payment-gateway fees.

**Allowed implementation:** chart role/account definition, deterministic resolution, tenant mapping rules, migration/manual-review handling, persistence and focused tests.

**Forbidden scope:** settlement journals, 1110 movement, Input GST posting, tax-document import/API, adjustment posting, TDS, Banking reconciliation, Razorpay live adapter, UI, and PAY-ATOMIC changes.

**Expected authorities:** canonical accounting chart, Migration 025 authority, server-side fee-account resolver, PostgreSQL authoritative persistence.

**Persistence changes:** only the governed account role/mapping and required migration metadata; preserve account IDs and posted journals.

**Accounting effects:** none for historical or new settlements; this package establishes account authority only.

**Security boundary:** no client/operator ability to manufacture or select arbitrary ledger accounts outside governed mappings.

**Concurrency requirements:** account resolution/mapping must be read inside the future settlement transaction; ambiguous concurrent mapping changes fail closed.

**Test requirements:** canonical role uniqueness, normal balance/type, tenant isolation, migration/manual-review handling, historical journal immutability, deterministic resolution, and rejection of generic/1110/actual-bank misuse.

**Completion criteria:** one authoritative provider-fee role exists, generic `5100` is not silently substituted, all ambiguous businesses fail closed, and `PAY-SETTLE-01B` can consume the resolver without chart ambiguity.

## Accounting roadmap

Structurally complete:

- canonical A/R and Credit Note-adjusted outstanding;
- Payment and external provider identity;
- Customer Advance/unapplied receipts;
- allocation and overpayment preservation;
- PAY-ATOMIC financial completion;
- provider recovery and credential-version verification;
- accounting authority alignment/migration structure;
- ProviderSettlement identity and evidence adapter.

Remaining core packages:

1. **ACCT-PROVIDER-FEE-01** — provider fee account authority;
2. **PAY-SETTLE-01B** — settlement journal authority for 1110 → actual bank and governed fee components;
3. **PAY-SETTLE-TAX-01** — provider tax-document/GST authority, unless safely sequenced as a constrained extension after fee posting;
4. **Banking settlement linkage/reconciliation** — separate settlement-to-statement linkage and reconciliation automation.

The likely remaining core accounting work is **four packages**, with the tax package potentially preceding or being tightly separated from settlement posting depending on the fee-only policy approved in the next readiness gate. Live Razorpay, live PostgreSQL, and bank operational verification are separate from core structural completion.

## Scope and repository state

Only this report was created. No production code, Report 114/115, Android changes, temporary files, or unrelated artifacts were modified. Nothing was staged, committed, or pushed.
