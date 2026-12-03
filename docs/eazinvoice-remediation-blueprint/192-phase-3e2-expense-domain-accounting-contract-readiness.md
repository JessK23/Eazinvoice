# Phase 3E.2 — Expense Domain and Accounting Contract Readiness

## Baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD == origin/main == 814ab49529cb60e9e2085bd46195c58741a44eab`
- Staging index: empty
- No implementation, schema migration, accounting mutation, staging, commit, push or deployment was performed.

## Controlling architecture

The blueprint assigns direct Expense capability to `3E-PUR-02` and requires reuse of existing accounting, Banking, tax, DocumentService, reporting and authorization authorities. Current code confirms that Vendor Bills are the implemented purchase-liability domain and that “expense” reporting is currently derived from posted Vendor Bills and Vendor Credits. No direct Expense authority exists.

The following distinctions are explicit:

- **Existing contract:** Vendor Bill recognition, A/P, tax, payment, reversal/refund, reporting and workspace authority.
- **Proposed contract:** a narrowly scoped directly paid Expense record and atomic financial event.
- **Unresolved/deferred:** unpaid Expense, reimbursement, advances, prepaids, recurring expenses, capital expenditure, approval workflow, direct Expense GST/ITC and FX.

## Expense domain definition

The initial Expense domain should represent a direct business expenditure paid at recording time, not a supplier liability. It must not represent:

- a Vendor Bill or a second A/P document;
- an employee reimbursement claim;
- an advance or prepaid balance;
- a recurring schedule;
- a capital-asset acquisition;
- a journal-only correction.

Those concepts require separate contracts or remain under existing Vendor Bill/Accounting authorities.

## Ownership model

- **Purchases:** Expense entry, list/detail presentation and payee/context fields.
- **Accounting:** category/account resolution, recognition journal, period validation, immutability, reversal and financial reporting.
- **Banking:** actual bank/cash account and later statement reconciliation; it does not recognize the Expense.
- **Reports:** ledger-derived Expense projections only.
- **Documents:** receipt attachments only after source linkage and authorization are defined.

This matches the existing ownership model and introduces no competing owner.

## Proposed minimum data contract

| Field | MVP decision |
|---|---|
| Expense identity | Required; server-generated immutable ID |
| Business/workspace identity | Required; server-derived/validated, never trusted from Web alone |
| Expense date | Required; validated against accounting period |
| Accounting date | Required or server-derived under existing period rules |
| Description | Required |
| Expense category | Required presentation classification, not a ledger authority by itself |
| Expense account reference | Required for posting; resolved and validated by backend |
| Currency | Required; MVP must equal the business-supported currency; no FX |
| Gross amount | Required, positive finite monetary value |
| Taxable amount/components | Deferred from MVP; no GST credit from a bare user amount |
| Supplier/payee reference | Optional MVP display field; no Vendor Bill relationship implied |
| Payment status | MVP fixed to paid/recorded after atomic success |
| Supporting document reference | Deferred consumer contract; no orphan attachment acceptance |
| Lifecycle status | `recorded` and `reversed` for MVP; no arbitrary client status |
| Creation/update metadata | Required audit timestamps and actor identity |
| Idempotency identity | Required business-scoped key with payload binding |

## Accounting recognition contract

### Preferred MVP: direct paid, zero-tax Expense

For a valid immediate paid Expense:

`Dr validated expense account = gross amount`

`Cr validated actual bank/cash account = gross amount`

The entry must be created by one backend financial command inside the existing accounting/period/transaction boundary. The browser only submits intent and renders the authoritative result.

The MVP does not create A/P, Customer Advance, a Vendor Bill, a Payment Allocation, a settlement, or a bank statement match.

### Deferred cases

- **Unpaid Expense:** deferred; remains outside MVP rather than creating an implicit liability.
- **Paid later:** deferred with unpaid Expense because it requires a separate payable/settlement contract.
- **Partial payment:** deferred; no partial financial state is invented.
- **Advance-adjusted Expense:** deferred.
- **Reversed Expense:** MVP should support a controlled backend reversal of a recorded Expense, using an immutable compensating event and existing period rules. If that cannot be composed safely, reversal is a prerequisite rather than a Web action.

## Direct Expense versus Vendor Bill

Option A—direct paid Expense only—is preferred. It avoids introducing a second accounts-payable workflow while still providing a useful direct-cost record. Unpaid supplier obligations remain Vendor Bill-owned. A supplier invoice must not be entered as a direct Expense merely to bypass Vendor Bill controls.

Option B—draft and posted Expense without unpaid liability—is possible but adds draft lifecycle and posting authority without solving settlement semantics; defer it.

Option C—full paid/unpaid Expense lifecycle—is rejected for the first package because it duplicates Vendor Bill A/P, payment, tax, correction and ageing authority.

## Chart of Accounts mapping

The current chart provides governed expense roles such as `5100` Operating Expense and `5300` Payment Provider Fees. It does not provide a direct Expense category registry. The backend must therefore require an explicit validated expense account reference or a governed default mapping, and reject:

- missing or ambiguous mappings;
- inactive accounts;
- non-expense account types or wrong normal balance;
- cross-business accounts;
- unsupported categories;
- mapping changes that would rewrite a posted Expense.

The mapping/fingerprint must be captured in the posting evidence so later chart changes cannot reinterpret historical entries.

## Payment and settlement

Existing Vendor Bill payment endpoints cannot be reused unchanged because they imply a Vendor Bill payable. The MVP needs a separate semantic backend command for “record direct paid Expense,” but it may reuse existing validated bank/cash account, currency, idempotency, period, journal and reconciliation primitives internally.

Required behavior: validate business/workspace, account, amount, currency, period and actor before mutation; atomically persist the Expense and balanced journal; bind retries to a business-scoped idempotency key and payload fingerprint; preserve an uncertain outcome rather than blindly retrying; and leave no Expense or journal on failure.

Bank statement matching remains a separate Banking operation after the accounting event.

## Currency

MVP currency must equal the authoritative business currency or another explicitly configured supported currency with an existing conversion authority. Because no direct Expense FX contract was found, reject mismatches and do not introduce conversion, gains/losses or multi-currency settlement.

## GST and tax

Existing Vendor Bill and provider-tax authorities cannot be assumed to authorize direct Expense Input GST. The MVP should be zero-tax/non-GST only, with tax fields absent or explicitly zero. A later tax package may add GST only after supplier evidence, component conservation, eligibility, account resolution and correction/reversal rules are defined.

## Lifecycle and reversals

Recommended MVP states:

1. `recorded` — Expense and journal committed atomically.
2. `reversed` — original record remains immutable; a linked compensating financial event is committed through Accounting authority.

No client-driven delete, silent edit, approval, archive, payment retry or status transition is permitted after recording. Draft support should be deferred unless the backend contract explicitly requires it; a draft that has no financial effect must not be presented as a posted Expense.

## Document support

DocumentService is reusable for receipt files, with business ownership, safe storage keys, metadata integrity and authorized retrieval. Attachments should be deferred from the first accounting package unless source linkage, orphan prevention, deletion/retention and object-level access are included and tested.

## Tenant and role authority

The new command must require authentication, business membership, workspace scope and object-level business ownership. Posting permission must be determined by server-side role/entitlement authority, not navigation visibility. Audit metadata must identify actor and business. Cross-business account, Expense, bank and document references must fail closed.

## Persistence and idempotency

The Expense record needs a unique business-scoped identity and an immutable financial-event identity. The idempotency key must bind to the full economic payload, including account, amount, currency, date and business. Same-key same-payload retries return the same result; same-key different-payload requests fail; concurrent submissions serialize safely; uncertain external/runtime outcomes do not permit blind duplicate posting; and Expense plus journal rollback together.

## Reporting integration

The Expense must flow into existing ledger-derived P&L, expense totals, General Ledger, Trial Balance and Balance Sheet/cash views through the posted journal. No parallel browser or report calculation is permitted. With zero-tax MVP, GST reports remain unchanged. Banking reconciliation may later match the posted cash/bank line but must not create a second accounting event.

## MVP option comparison

| Option | Assessment |
|---|---|
| A. Direct paid, zero-tax Expense | **Preferred**; smallest scope, no A/P duplication, reuses journal/bank/period authority |
| B. Draft and posted Expense without unpaid liability | Defer; adds lifecycle complexity without resolving settlement semantics |
| C. Full paid/unpaid Expense lifecycle | Reject for MVP; duplicates Vendor Bill liability, payment, tax and ageing authority |

## Recommended MVP

Approve a backend-first direct paid Expense contract limited to:

- business-scoped Expense record;
- validated expense-account mapping;
- authoritative business currency;
- positive zero-tax amount;
- atomic Expense-plus-journal recording against an actual bank/cash account;
- business-scoped idempotency and concurrency protection;
- immutable recorded state and controlled reversal;
- ledger-derived reporting;
- no Web page until backend acceptance passes.

Explicit exclusions: unpaid liabilities, Vendor Bill conversion, reimbursement, advances, prepaids, recurring expenses, capital expenditure, approvals, attachments, GST/ITC, TDS, FX, settlement automation, Banking matching and Mobile/Eazy parity.

## Implementation dependencies

1. Approve this domain/accounting contract.
2. Implement and test Expense persistence plus atomic accounting authority.
3. Add API authentication, workspace/role authorization and idempotency.
4. Independently accept backend financial behavior, including rollback and concurrency.
5. Add the narrow Purchases Web surface.
6. Independently accept the Web surface.
7. Controlled commit/push.
8. Run live PostgreSQL, browser and production validation separately.

## Test and acceptance matrix

Backend unit/integration tests must cover valid direct Expense recording, invalid/zero/negative amounts, currency mismatch, inactive/wrong/cross-business account, unsupported category, idempotency replay and payload mismatch, concurrent recording, atomic rollback, period restrictions, reversal and report projections. They must prove no Vendor Bill, A/P, duplicate journal or GST posting is created.

Live PostgreSQL tests must cover persistence/reload, unique constraints, transaction rollback, competing submissions and process concurrency against the isolated test database. Browser tests come only after the API is accepted and must cover workspace context, role restrictions, malformed/error states and authoritative totals. Runtime validation must cover tenant isolation and Render deployment separately.

## Unresolved decisions

- Whether MVP reversal is included immediately or follows as a second backend package.
- Which roles may post direct Expenses.
- Whether a business may configure multiple bank/cash destinations.
- Whether zero-tax MVP permits a supplier/payee reference without a Vendor Bill.
- The later GST evidence and eligibility contract.
- Future reimbursement, approvals, recurring, prepaid and capital-expense semantics.

## Open runtime gates

PostgreSQL persistence/reload, test-role isolation, live multi-process concurrency, browser/responsive behavior, live tenant/role/entitlement verification, Render deployment and production smoke verification remain open.

## Final verdict

**ACCOUNTING CONTRACT READY FOR APPROVAL**

The proposed direct-paid, zero-tax Expense contract is narrow, avoids Vendor Bill duplication and can reuse existing authorities. It is not yet authorization to implement. Implementation should begin only after this contract and the unresolved decisions required for the chosen MVP are approved. Report 192 is intentionally left untracked and unstaged.
