# EazInvoice Master Product Specification V3.0

Status: owner-approved scope consolidated; detailed implementation contracts and acceptance pending. Source baseline: 2fb5441c0ec02b83cd98a2d1cdea58baac88699f. This document records FWB-OD-01–44 approved in the product-study conversation. It does not certify implementation or authorize operational execution.

## Product direction and authority
AI-powered integrated MSME business management platform for freelancers, service providers, traders, retailers, companies and groups. Clean-slate web and Android interfaces, shared backend business authority. Manufacturing, HR, payroll and full ERP deferred. Preserve legacy clients as functional evidence until controlled replacement. The approved Master Architecture Baseline V1.0, FIN-01–32, explicit owner decisions and backend suspension checkpoint remain controlling; this product specification does not weaken them.

## Approved decision register
- FWB-OD-01: Quotations and estimates: accepted quotation converts to reviewable invoice draft.
- FWB-OD-02: Goods receipt notes: partial/full receipt against purchase orders.
- FWB-OD-03: Service completion notes: partial/full completion against work orders.
- FWB-OD-04: Purchase document matching: orders, receipts and bills.
- FWB-OD-05: Product and service catalogue: reusable items, units, rates and tax details.
- FWB-OD-06: Controlled vendor advances: distinct from bill settlement.
- FWB-OD-07: Document relationship tracking: linked commercial and financial records.
- FWB-OD-08: Web and Android functional parity subject to authorization.
- FWB-OD-09: Unified financial transaction centre.
- FWB-OD-10: Customer and vendor statements.
- FWB-OD-11: Cash flow management: distinguish forecast from actual.
- FWB-OD-12: Financial exception centre.
- FWB-OD-13: Report drill-down and PDF/Excel exports.
- FWB-OD-14: Company budgets and actual-versus-budget monitoring.
- FWB-OD-15: Financial closing checklist.
- FWB-OD-16: Statutory integration roadmap: evaluation only, not live filing.
- FWB-OD-17: Intelligent Eazy AI workspace with explicit consequential action confirmation.
- FWB-OD-18: Intelligent document extraction into reviewable drafts.
- FWB-OD-19: Configurable company-scoped role templates.
- FWB-OD-20: Configurable approval workflows and maker-checker controls.
- FWB-OD-21: Unified business task centre.
- FWB-OD-22: Business notification preferences and delivery history.
- FWB-OD-23: Subscription and usage centre.
- FWB-OD-24: Account security centre.
- FWB-OD-25: Centralised authorised document centre.
- FWB-OD-26: Guided onboarding and contextual help.
- FWB-OD-27: Dedicated platform administration portal.
- FWB-OD-28: Integrated customer support.
- FWB-OD-29: Unified integration centre.
- FWB-OD-30: Validated bulk import and data migration.
- FWB-OD-31: External accounting interoperability evaluation.
- FWB-OD-32: Integrated inventory management.
- FWB-OD-33: Company warehouse and stock location management.
- FWB-OD-34: Inventory valuation and accounting integration subject to approved policy.
- FWB-OD-35: Lightweight CRM.
- FWB-OD-36: MSME business management positioning.
- FWB-OD-37: Unified 15-group information architecture subject to reconciliation.
- FWB-OD-38: Independent document status dimensions.
- FWB-OD-39: Central financial calculation contract.
- FWB-OD-40: Standardised exception handling.
- FWB-OD-41: Consolidated development packages.
- FWB-OD-42: Preserve existing subscription benefits before redistribution.
- FWB-OD-43: Shared web and Android functional contracts.
- FWB-OD-44: Permanent version-controlled product specification.

## Functional baseline
Each group requires company-scoped list/detail/create/edit where applicable, permission-aware actions, search/filter, loading/empty/error states, audit and parity tests. Listed features are target scope, not claims of existing implementation.
| Group | Target capabilities | Benefit |
|---|---|---|
| Dashboard | Business overview, financial cockpit, KPIs, activity, quick actions | Operational visibility |
| Eazy AI | Assistant, extraction, insights, action history, usage | Reduced manual work |
| Sales & CRM | Customers, opportunities, quotations, invoices, receivables, credit notes, statements; sales orders and delivery notes require detailed reconciliation | Sales-to-collection |
| Purchases | Vendors, PO/WO, GRN, service completion, bills, expenses, returns, credits, payables, statements | Procurement control |
| Inventory | Catalogue, stock movements, warehouses, transfers, adjustments, reservations, reconciliation, reorder, valuation | Stock visibility |
| Financial Transactions | Receipts, payments, advances, requests, allocations, refunds, reversals, exceptions | Settlement integrity |
| Accounting | Chart, journals, ledger, trial balance, opening balances, periods, years, closing | Financial integrity |
| Banking | Accounts, statements, reconciliation, bank/cash books | Cash control |
| Reports & Analytics | Financial statements, cash flow, sales/purchases/stock, ageing, budgets, analytics | Decision support |
| Tax & Compliance | Tax profile, GST/TDS reports and reconciliation, calendar, readiness | Compliance preparation |
| Tasks & Approvals | Tasks, requests, approvals, history, reminders | Accountability |
| Documents | Commercial records, attachments, relationships, authorised retrieval | Traceability |
| Business Settings | Companies, branding, team, roles, approvals, integrations, notifications, audit | Company administration |
| My Account | Personal profile, KYC, subscription, usage, security, appearance | Account control |
| Help & Support | Knowledge base, tutorials, tickets, requests, announcements | Assistance |

Separate platform administration: subscribers, revenue, billing, KYC review, payment recovery, AI usage, scheduler, notification operations, health, security, audit and support. No blanket customer ledger access.

## Core workflows
```mermaid
flowchart TD
 A[Select authorised company] --> B[Select vendor]
 B --> C[Draft PO or WO]
 C --> D[Approval if required]
 D --> E[Issue order]
 E --> F[Partial or full goods receipt or service completion]
 F --> G[Match vendor invoice and receipt]
 G --> H[Recognise vendor bill]
 H --> I[Authorised payment or advance allocation]
 I --> J[Reconciliation and reporting]
 B --> K[Direct vendor bill]
 K --> H
 B --> L[Immediate expense]
 L --> J
```
PO/WO is a commitment, not a payable. Direct PO/WO payment route is disabled; controlled advances require separate implementation. Receipt recognition, inventory valuation, matching tolerances and tax timing require approved accounting rules. Immediate expense must not duplicate vendor liability.
```mermaid
flowchart TD
 A[Select company and customer] --> B[Optional quotation]
 B --> C[Invoice draft]
 C --> D[Review and finalise]
 D --> E[Immutable PDF and delivery]
 E --> F[Receipt and allocation]
 F --> G[Reconcile and report]
 H[Advance receipt] --> F
```
Accounting recognition occurs at each applicable event, not only at settlement. Inventory dispatch, returns and sales-order handoffs require detailed contracts.
```mermaid
flowchart TD
 A[Authorised commercial event] --> B[Pending financial event]
 B --> C[Balanced journal and exact reciprocal linkage]
 C --> D[Derived ledger and integrity validation]
 D --> E[Atomic commit or rollback]
 E --> F[Reconciliation and reporting]
```
Other required workflows: receipt allocation/reversal, refund reservation and confirmation, payment reversal, vendor advance, stock receipt/dispatch/return/transfer/adjustment, bank import/match/unmatch, period close/reopen, AI preview/confirm/execute, secure invitation/seat reservation, KYC submit/review, subscription activate/renew/terminate, support ticket lifecycle, document import and error recovery.

## Lifecycle and interaction
Separate commercial, approval, delivery, settlement, accounting and reconciliation states. Drafts editable under authorization; posted records immutable with corrective lineage. Archive is visibility, not deletion or reversal. Pending/uncertain provider outcomes must not display success or permit blind retry. Exact transition matrices pending. Standard states: loading, empty, denied, validation error, conflict, offline, pending, uncertain, confirmed and recoverable failure. Revalidate company context and permissions before consequential operations.

## Protected business rules
Distinct user_id, business_id and company_id. Individual personal workspace, company single default, group minimum two companies. Explicit company selection, independent ledgers, no sibling KYC inheritance or cross-company financial references. Independent intercompany commercial records permitted. One parent subscription; Free/Standard 0 additional seats, Pro 2, Business 4 per company, owner excluded. Pending valid invitations reserve seats; suspension revokes access and releases seat. No direct downgrade; controlled termination and fresh lower-tier registration with new identities. Retention/export/settlement/email release details pending.
FIN-01–32 control financial authority: commercial records authoritative for transactions, financial events for posting identity and lineage, journals/lines for accounting, derived ledgers nonadditive. Exact money, atomic posting, company-scoped idempotency, no silent historical corrections, no direct balance edits. Same company/customer/currency allocation, reversals restore availability without cash movement, confirmed refunds only, pending holds. No self approval. Backend owns calculations, entitlements and consequential actions.

## Visual and platform baseline
Preserve approved V2 visual direction, official logo, public homepage identity, flyers and carousel interaction; public branding independent of authenticated appearance. Six themes: Classic Navy & Gold default (#061A3A/#0B2B64/#D39B16/#F7EBCB/#F6F8FC); Emerald Executive, Midnight Gold, Slate & Teal, Royal Purple, Graphite. No seventh theme. Personal theme separate from company document branding. Web collapsible sidebar, search, company selector and contextual actions; Android touch-first navigation and equivalent authorized outcomes. Existing frontend-next is a prototype, not accepted application. Exact V2 archive reconciliation and Android technology choice pending.

## Source traceability and unresolved contracts
Source paths at baseline commit: apps/frontend-next/src/workflows.ts (existing eight-group register); apps/api/src/server.js (plan endpoint lines 4586–4592, report catalogue 5405–5437, disabled PO/WO payment 8202–8220); apps/mobile/app.js (commercial/financial API methods 363–468). Earlier FWB study identifies routes, not verified runtime. Reconcile all 25 docs/eazinvoice-target-architecture files, legacy web/mobile controls, actual API methods, schemas and permissions before implementing each package. Preserve approved architecture and FIN documents. Detailed source-to-screen/action/endpoint/entitlement/state/test matrix remains pending.
Open decisions: actual plan catalogue/prices/limits and existing promises; tax/discount/FX/rounding contract; inventory valuation/COGS and receipt recognition; negative stock/reservation policy; matching tolerances; approval thresholds; statutory provider eligibility; retention; Android stack; full V2 asset verification. No invented defaults for consequential rules. Sales orders/delivery notes are proposed navigation details, not separately accepted implementation contracts.

## Development and acceptance
Packages: foundation; commercial operations; inventory; financial operations; accounting/banking; analytics/compliance/AI; collaboration/administration; integrated acceptance. For each: source pre-audit, bounded implementation, post-audit, actual behavior tests and independent acceptance. Verify company isolation, role/entitlement denial, no duplicate recognition, correct state transitions, monetary precision, concurrency, rollback, recovery, accessibility, responsive behavior, Android parity and report reconciliation. Synthetic UI fixtures are not runtime financial acceptance.
Backend GC-04A PARTIAL, Gate B conditionally accepted, Gate C not executed, GC-04B not authorized, candidate locked, Stage 3/production NO-GO. Resume backend at GC-04A-FINAL under separate authorization. DEP-01 remains partial; recovered files non-operational. No SQL, migrations, live providers, deployment, production activation or backend changes authorized by this document.
Repository reconciliation accepted with limitations: missing historical 225-path register, excluded local Android/root package changes, local frontend lockfile and historical equivalence gaps. No claim of exhaustive recovery.
