# Phase 3E.1 — Expense Capability Readiness and Package-Selection Gate

## Baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD == origin/main == 814ab49529cb60e9e2085bd46195c58741a44eab`
- Staging index: empty
- No source, database, configuration, staging, commit, push or deployment changes were made.

## Blueprint scope

The Phase 3B.5 blueprint assigns Expense to `3E-PUR-02`. The controlling reuse rule is to build a dedicated Expense workflow only if repository inspection confirms the capability is absent, while reusing the existing accounting/chart/journal, Banking, tax, DocumentService, business/role and reporting authorities. A second ledger, payment engine or document store is prohibited.

## Expense capability inventory

Repository-wide inspection found no implemented direct Expense authority:

| Capability | Finding | Evidence |
|---|---|---|
| Expense model/entity | Not found | No dedicated Expense model or persisted collection in `apps/api/src` |
| Expense API | Not found | `apps/api/src/server.js` has no `/expenses` route; `apps/api/src/client.js` has no Expense client methods |
| Expense service/store methods | Not found | No dedicated create/list/get/update/approve/post Expense methods |
| Expense Web page | Not found | No `data-dashboard-page="expenses"` or Expense detail/create page |
| Expense tests | Not found | Existing tests explicitly assert Expense remains unavailable |
| Expense accounting posting | Not found | Existing expense totals are derived from Vendor Bill/purchase accounting and reports |
| Expense categories | Not found | No Expense-specific category-to-account authority |
| Expense payment handling | Not found | Existing payment endpoints are for customer payments, Vendor Bill payments, invoice/PO paths and Banking; no Expense settlement endpoint |
| Expense attachments | Not found | Generic DocumentService exists, but no Expense-owned document association or access contract |
| Expense approvals | Not found | Existing approvals concern supported business/document workflows; no Expense lifecycle |

The repository does contain legitimate uses of “expense” for P&L/report projections, AI report summaries, Vendor Bill line descriptions, accounting roles such as `operating_expense`, and the planned `expense.create` action contract. These are not evidence of an Expense domain. The action contract is explicitly future/planned and current tests require Expense to remain unavailable.

## Expense versus Vendor Bill

Vendor Bills are implemented supplier-liability documents with vendor identity, payable balance, tax fields, lifecycle restrictions, payment authority, reversal/refund behavior and accounting postings. A direct Expense would be a distinct business-cost record, likely paid or reimbursed without creating the same supplier payable lifecycle.

The repository does not currently establish whether a direct Expense may remain unpaid, must be paid immediately, may be reimbursable, may be recurring, may have a supplier, may link to a Vendor Bill, or requires approval. These are **unknown**, not supported behaviors. No implementation may infer them from Vendor Bill behavior.

## Accounting authority

Existing accounting authority supports:

- Vendor Bill expense, Input GST and A/P posting;
- operating expense and purchase-adjustment chart roles;
- payment, reversal, refund, period, journal and reporting controls;
- Banking and reconciliation authorities.

It does not expose a direct Expense recognition contract, source-event identity, debit/credit rule, category mapping, approval-to-post transition, reversal rule, or idempotency contract. Therefore Expense accounting is not implementation-ready. The first prerequisite must define the direct Expense economic event and its accounting treatment while reusing existing journal and period authority.

## Payment authority

Existing payment infrastructure is not sufficient evidence for Expense settlement. It covers customer receipts, Vendor Bill payments, invoice/PaymentRequest flows, provider settlement and Banking reconciliation. No Expense payment endpoint establishes whether money is a bank/cash disbursement, employee reimbursement, supplier settlement, or an unpaid expense.

Currency and payment-mode validation already exists for Vendor Bill payments, but those rules cannot be copied into Expense without an Expense settlement contract. Idempotency, reversals, refunds and bank linkage must be specified for the direct Expense event first.

## Category authority

The canonical chart contains governed expense roles, including operating expense and provider-fee expense. It does not provide a business-facing Expense category registry or an accepted mapping from an arbitrary category to a ledger account. The Web must not allow a user-selected label to become a ledger account. Category authority is a prerequisite to any posting implementation.

## GST and tax authority

Vendor Bill and provider-settlement tax authorities are implemented, including Input GST evidence and guarded settlement accounting. No direct Expense tax contract was found for taxable/non-taxable treatment, supplier GST identity, component allocation, eligibility, reversals or reporting. Direct Expense GST must not be inferred from Vendor Bill or provider-tax behavior.

## Document and attachment support

DocumentService and business-scoped storage/access controls exist and are reusable. However, there is no Expense document classification, source-event linkage, attachment lifecycle or Expense-specific authorization contract. Attachment support is therefore a later consumer package, not evidence that Expense is ready to post.

## Workflow and lifecycle

No persisted Expense states were found. Draft, submitted, approved, rejected, posted, paid, cancelled and reversed behavior are all undefined for direct Expenses. Existing business approvals and document lifecycles must not be reused until their relationship to a direct Expense event is explicitly designed.

## Web readiness

Purchases is the correct eventual owner because the blueprint places Expenses alongside Vendor Bills and supplier workflows. The existing dashboard already keeps Expense unavailable and has reusable workspace/context, error-state and list/detail patterns. No Expense page should be added yet. A future implementation would need an explicitly bounded list/create/detail flow that calls a new accepted backend authority and never calculates ledger values in the browser.

## Tenant and security readiness

The repository has established authentication, business scope, workspace context and object-level authorization patterns for existing domains. There is no Expense route or record against which Expense-specific cross-business, role, approval or document-access behavior can be verified. Security is therefore a design prerequisite for the new authority, not a demonstrated blocker in existing code.

## Cross-module boundaries

- Purchases must own the Expense presentation and supplier-facing context, while Vendor Bills remain payable documents.
- Accounting must own recognition, chart mapping, journals, periods, reversals and financial statements.
- Banking must own bank statements, disbursement matching and reconciliation; it must not be used as a substitute for Expense posting.
- Reports must consume accounting-derived Expense results rather than calculate them.
- DocumentService may be reused for receipts only after source linkage and access rules are defined.

No direct Expense capability is currently a presentation-only reuse of an existing authority; a small new backend domain contract is required.

## Test evidence

Targeted read-only tests passed: **21 passed, 0 failed, 0 skipped** across action contracts, accounting ownership and Banking exposure. They confirm Expense and Quotation remain unavailable, Accounting/Reports ownership is distinct, and Banking does not implement browser accounting. No test proves an Expense record, posting, payment, tax treatment or lifecycle because those capabilities do not exist.

## Prioritized gap register

### A. Blockers for Expense MVP

1. **EXP-01 — Direct Expense domain authority** — High. Define the record, source identity, business/workspace lineage, currency and lifecycle.
2. **EXP-02 — Accounting recognition contract** — High. Define category/account mapping, journal event, period behavior, idempotency, reversal and reporting impact using existing accounting authority.
3. **EXP-03 — Settlement semantics** — High. Decide paid/unpaid/reimbursed behavior and whether bank/cash disbursement or Vendor Bill linkage is in scope.
4. **EXP-04 — Tax contract** — High. Define GST eligibility, components, supplier data and correction behavior without inferring Vendor Bill rules.
5. **EXP-05 — Security and approval contract** — High. Define roles, approval states, object authorization and document access before routes exist.

### B. Later Expense enhancements

- Receipt/document attachment consumer.
- Recurring Expenses.
- Employee reimbursement.
- Approval queues and reminders.
- Expense-to-Vendor-Bill or expense-to-payment links.
- Mobile/Eazy parity.

### C. Existing Vendor Bill functionality to reuse

- Workspace/business scoping and object authorization patterns.
- Detail/list presentation conventions.
- Existing payment outcome/idempotency error contract where semantically applicable.
- Existing accounting, tax, period, reporting and DocumentService authorities.

### D. Unsupported features

Direct Expense creation, posting, payment, reimbursement, approval, recurring schedules, direct Expense GST, category mappings and Expense attachments are unsupported until separately authorized.

### E. Runtime gates

PostgreSQL persistence/reload, isolated test-role verification, multi-process concurrency, browser/responsive behavior, live tenant/role verification, Render deployment and production smoke tests remain open from Phase 3D.

## Recommended implementation boundary

Do not implement an Expense UI yet. The smallest safe next package is a read-only **3E.2 / ACCT-EXPENSE-01 Expense Domain and Accounting Contract Readiness Gate** that settles EXP-01 through EXP-05. It should inspect whether an existing generic financial-event or purchase primitive can safely be extended, define the minimum authority and explicit exclusions, and decide whether implementation is warranted.

If that gate authorizes implementation, the first MVP should be limited to a business-scoped Expense record, a governed lifecycle, an accounting event using existing journal authority, and focused tests. It must exclude recurring expenses, reimbursement, approvals, attachments, tax-credit claims, payment automation and Banking reconciliation unless each is explicitly included by the accepted contract.

## Open runtime gates

The current production/runtime limitations remain unchanged: live PostgreSQL persistence/reload and concurrency, test-role isolation, browser/responsive/deep-link verification, live tenant/role/entitlement verification, Render deployment and production smoke verification.

## Readiness verdict

**ACCOUNTING CONTRACT REQUIRED FIRST**

The repository has sufficient shared primitives to design an Expense capability, but no accepted direct Expense authority exists. A Web implementation now would require inventing persistence, accounting, payment and tax semantics. Run the narrow accounting/domain contract gate before any Expense source changes.

Report 191 is intentionally left untracked and unstaged.
