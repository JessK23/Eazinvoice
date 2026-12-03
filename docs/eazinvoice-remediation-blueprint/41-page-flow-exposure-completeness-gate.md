# EAZINVOICE — PAGE & FLOW EXPOSURE COMPLETENESS GATE

## 1. Executive Summary

This is a read-only architectural discovery of the repository at the post-3C.7 working-tree state. It starts from actual backend routes, authorities, Web surfaces, Mobile routes, and action contracts, then maps findings back to remediation packages.

The dominant result is exposure and flow incompleteness, not wholesale absence of backend capability. Accounting, reporting, banking, KYC, documents, subscriptions, customers, vendors, invoices, purchase orders/work orders, Vendor Bills, credits, refunds, and reversals have meaningful backend support. The Web does not expose every supported capability as a dedicated canonical page, and some labels still land in broad Accounting, Reports, or mixed workflow surfaces.

The most important findings are:

- General Ledger is implemented as a backend capability at `GET /accounting/general-ledger`, but no dedicated canonical Web GL page is exposed.
- Expense and Quotation are not current workflows; their action contracts explicitly describe future/unavailable work.
- Vendor Bill is exposed under Purchases, but its accepted surface is primarily list/create/detail/payment and does not equal complete PO relationship, attachment, reporting, and accounting-drilldown coverage.
- Command Center is correctly bounded as summary/navigation, but the shared dashboard shell still contains mixed operational workflows and broad destination links.
- Mobile has a smaller route model and consumes several backend/report capabilities without Web-equivalent page ownership.
- Static tests are strong for authority and action contracts, but browser runtime destination, DOM, network, entitlement, tenant-isolation, and retry behavior remain unverified.

**Final discovery verdict:** the next useful increment is a dedicated General Ledger Web exposure package, conditional on formal acceptance and commit of the uncommitted 3C.7 work. Expense is **CONDITIONAL** at most; Quotation is **BLOCKED**; General Ledger Web exposure is **RECOMMENDED**.

## 2. Baseline

Captured before this report was created:

| Check | Result |
|---|---|
| Branch | `main` |
| HEAD | `bda000fabb31890fc9864eaf58f242b8ec1699ca` |
| `origin/main` | `bda000fabb31890fc9864eaf58f242b8ec1699ca` |
| Committed baseline | HEAD and origin/main are equal |
| Staged files | None |
| Tracked working-tree changes | `android/app/build.gradle`; `apps/web/dashboard.html` |
| Uncommitted accepted/corrected work | Phase 3C.7 artifacts are present as working-tree changes/untracked architecture material; 3C.7 is not committed |
| Unrelated untracked artifacts | `.gradle-*`, `.tmp-*`, device/recovery artifacts, screenshots, plugin ZIPs, `tools/`, and other pre-existing docs/tests |
| Audit-created files | This report only |

The existing `40-phase-3c7-completion-report.md` states that 3C.7 changed `dashboard.html`, `tests/accounting-ownership.test.js`, and that report. Current Git status shows the implementation/test/report material is not committed. Therefore this audit separates **COMMITTED BASELINE** from **UNCOMMITTED ACCEPTED/CORRECTED WORK** and does not treat 3C.7 as an immutable baseline.

## 3. Method

The audit inspected the target architecture, remediation blueprint, 3C.7 completion report, Web HTML/JavaScript, Mobile application, API client, API server routes, store/services, authority modules, action contracts, and relevant tests.

Each capability was traced as:

`Capability → Authority → Owner → Navigation → Surface → Handler → API client → API route → Service/store/authority → Result → End state`

The reverse checks searched for orphaned backend routes, orphaned Web buttons/forms, dead or misleading navigation, duplicate ownership, and cross-process handoffs. Architecture documents were used as target-state evidence; current production code and accepted authority contracts were used as current-state evidence.

## 4. Architectural Principle

Page ownership does not create domain authority. The browser consumes persistence, accounting, reporting, KYC, document, payment, entitlement, tax, and reconciliation authorities. It must not calculate or become authoritative for those domains.

The gate therefore treats API existence, service existence, navigation labels, and test name matches as insufficient. A capability is complete only when the user can enter a canonical page, perform a real action, observe a real result, understand the success/failure destination, and finish in a coherent end state.

## 5. Current Canonical Page Tree

The current Web is a dashboard-shell application with hash pages and a separate invoice document page:

```text
Home / Command Center
├─ AI Agent / Eazy
├─ Reports
│  ├─ Summary and report cards
│  ├─ Invoice / AR and ageing
│  ├─ Purchases / AP and ageing
│  ├─ P&L, GST, compliance, paid/advanced reports
│  └─ Reconciliation report links
├─ Sales
│  ├─ Customers
│  ├─ Invoices and Payments
│  ├─ Credit Notes / Refunds / Reversals via advanced workflow
│  └─ Quotation: label/action only; no current workflow
├─ Purchases
│  ├─ Vendors
│  ├─ PO / WO
│  ├─ Vendor Bills
│  └─ A/P and purchase reporting
├─ Accounting
│  ├─ Summary, books, chart, trial balance, drilldown
│  ├─ Governance / journals / periods / opening balances / close
│  └─ No dedicated General Ledger page
├─ Banking / Cash / Reconciliation
│  └─ Distributed through Accounting, Reports, and advanced workflows
├─ Compliance
│  ├─ GST position
│  ├─ Obligations/calendar
│  └─ GST/TDS drilldown and profile dependencies
├─ Business / User Access
│  ├─ Workspace overview and switching
│  ├─ Business profiles
│  ├─ Team/API/approval/notification/audit settings
│  └─ Account Settings / Subscription
└─ Help / manuals

Separate pages: login, access, onboarding, account settings, subscription, invoice editor.
```

## 6. Target Canonical Page Tree

The target tree should preserve the existing authorities while making owners and end states explicit:

```text
Command Center
Sales
  Customers
  Invoices
  Payments / Credits / Refunds / Reversals
  Quotations (future, non-posting)
Purchases
  Vendors
  Purchase Orders
  Work Orders
  Vendor Bills
  Vendor Payments / Credits / Returns
  Expenses (future, separate workflow)
Accounting
  Overview
  Chart of Accounts
  General Ledger
  Trial Balance
  Journals / Opening Balances / Period Controls / Year-end Close
  Accounts Receivable / Accounts Payable
Banking
  Accounts
  Transactions / Import
  Matching / Reconciliation / Settlement
Reports
  Shared reporting projections, including P&L, ageing, GST/TDS, sales, purchases, banking
Compliance
  GST / TDS configuration, obligations, filing support, tax reports
Documents
  Contextual document attachments and inspection, backed by DocumentService
KYC
  Profile upload, registry status, review, document inspection
Business / User Access
  Account profile, business profile, workspace switching, roles, entitlements
Subscription / Entitlements
Eazy
  Consumer only after underlying owners and action contracts are stable
```

## 7. Master Exposure Matrix

Status meanings: `COMPLETE`, `PARTIAL`, `BACKEND-ONLY`, `SURFACE-ONLY`, `MISSING`, `DUPLICATED`, `MISPLACED`, or `UNVERIFIED`.

| Domain / capability | Backend / authority | Current Web chain and status | Mobile / Eazy | Primary classification | Target owner / package |
|---|---|---|---|---|---|
| Command Center | summary/reporting consumers | Home KPIs, alerts, shortcuts; operational links remain in shell; partial | Mobile home; Eazy reads authorized data | SPLIT / PARTIAL | Command Center boundary; stabilize Web |
| Customers | persistence/customer authority | `#customers` form → client → customer route → customer list; terminal destination statically covered | Mobile create/list; Eazy no direct owner | KEEP / COMPLETE | Sales |
| Customer creation | customer authority + BASE-03 | Create → customer context/list → END; no implicit invoice handoff | Mobile terminal create | KEEP / COMPLETE | Sales |
| Invoices | financial/persistence/accounting | invoice page and dashboard lifecycle routes; draft/finalize/archive/restore/payment are present | Mobile create/finalize/archive/restore/payment | KEEP / PARTIAL | Sales lifecycle exposure |
| Invoice corrections | financial/accounting authority | credits/refunds/reversals exposed through advanced mixed workflow | Mobile API/actions; Eazy not a stable owner | REWIRE / PARTIAL | Sales corrections |
| Payments | payment/accounting authority | invoice and Vendor Bill payment routes; destination/runtime behavior not fully verified | Mobile payment actions | KEEP / PARTIAL | Sales or Purchases by source |
| Quotation | none identified for entity/persistence/lifecycle | no real page/API/persistence; labels are disabled/future | Mobile tile disabled; Eazy unavailable | BUILD / MISSING | Future Sales package |
| Vendors | persistence/vendor authority | `#vendors` form → vendor route → list; terminal destination statically covered | Mobile create/list | KEEP / COMPLETE | Purchases |
| PO/WO | purchase authority | invoice editor `type=po`, purchase page/list/issue; workflow is shared with invoice editor | Mobile purchase route and issue | KEEP / PARTIAL | Purchases |
| Vendor Bills | Vendor Bill/accounting/payment authority | `#vendor-bills` list/create and detail/payment routes; deeper documents/PO/reporting not one canonical surface | Mobile API/actions; no equivalent dedicated route | EXPOSE / PARTIAL | Purchases; Vendor Bill detail package |
| Expense | no dedicated entity/lifecycle/API/persistence found | report expense labels derive from PO/WO and are not an Expense workflow | Mobile displays backend expense metrics; no create workflow | BUILD / MISSING | Purchases; future Expense package |
| Accounting summary | Accounting authority | `#accounting` → accounting client/routes → server result; read-only | Mobile money/reports consumes reports | KEEP / PARTIAL | Accounting |
| General Ledger | financial reporting/accounting ledger | `GET /accounting/general-ledger` exists; no dedicated Web GL surface | Mobile report API only; Eazy not owner | EXPOSE / BACKEND-ONLY | Accounting; GL Web exposure |
| Account ledger drilldown | ledger authority | account-level drilldown is embedded in Accounting | Mobile not equivalent | KEEP / PARTIAL | Accounting |
| Trial Balance | financial reporting/accounting | route exists and Accounting renders result; embedded rather than dedicated | Mobile report result | KEEP / PARTIAL | Accounting |
| P&L | reporting authority over accounting projection | Reports detail route and dashboard report rendering; accounting interpretation is shared | Mobile Reports | KEEP / PARTIAL | Reports consumption / Accounting interpretation |
| AR/AP | invoice/purchase/payment projections | report detail routes; no complete dedicated operational AR/AP pages | Mobile report summaries | EXPOSE / PARTIAL | Accounting interpretation + Reports |
| Journals | Accounting authority | advanced governance form/route; runtime end state unverified | Mobile no equivalent mutation page | KEEP / PARTIAL | Accounting |
| Opening balances / periods / close | Accounting governance authority | advanced workflows/backend routes; mixed shell and runtime gating remain | Mobile period read view only | REWIRE / PARTIAL | Accounting governance |
| Banking accounts | bank authority | backend/client and distributed bank-book exposure; no clean Banking page tree | Mobile money route exposes summary | EXPOSE / PARTIAL | Banking exposure |
| Bank transactions/import | bank statement authority | route/service evidence; canonical Web surface not established | Mobile not equivalent | EXPOSE / BACKEND-ONLY | Banking |
| Reconciliation | bank-reconciliation authority | match/delete/summary routes; reports and advanced surfaces consume it | Mobile summary only | EXPOSE / PARTIAL | Banking |
| GST/TDS | compliance/tax authority | compliance profile, reports, advanced drilldown; mixed consumption | Mobile profile/status/report subset | KEEP / PARTIAL | Compliance |
| Documents | DocumentService/storage authority | KYC upload/inspection and invoice/PO archive evidence; contextual attachment coverage incomplete | Mobile KYC upload only | EXPOSE / PARTIAL | Documents/contextual exposure |
| KYC | AUTH-02 registry + DocumentService | profile upload and admin review routes; consumer review surface is constrained | Mobile upload/status; Eazy no owner | KEEP / PARTIAL | KYC |
| Subscription | subscription/entitlement authority | subscription page, checkout, lifecycle, `/subscriptions/me` | Mobile subscription management | KEEP / COMPLETE statically | Subscription/entitlements |
| Feature/tier/role gating | server entitlement authority | server gates plus Web rendering; live role rendering unverified | Mobile plan state | RUNTIME-VERIFY / PARTIAL | BASE entitlement contract |
| Business profile | persistence/KYC/profile authority | account/business forms and onboarding; navigation duplication remains | Mobile account/business forms | KEEP / PARTIAL | Business/User Access |
| Workspace switching | business/workspace authority | dashboard workspace switcher and selected options; live isolation unverified | Mobile active workspace | RUNTIME-VERIFY / PARTIAL | Business/User Access |
| Team/role access | workspace access authority | business workspace panels/routes and admin controls | Mobile no equivalent | EXPOSE / PARTIAL | Business/User Access |
| Eazy AI | AI service + authorized context | AI page/action exists; consumer of owners, not owner; action destination needs runtime proof | Mobile agent route | KEEP / PARTIAL | Eazy after owner stabilization |

## 8. Command Center Findings

Command Center is correctly suited to summaries, KPIs, alerts, recent activity, readiness signals, shortcuts, and navigation. It must not own ledger balances, tax calculations, reconciliation mutation, payment state, or domain persistence.

The current shell still places operational entry points, Accounting, Reports, Banking, Compliance, and workspace controls in the same dashboard document. The 3C.7 markers clarify intent, but the physical shell remains a potential ownership ambiguity. Classification: **SPLIT / PARTIAL**, not a backend authority defect.

## 9. Sales Findings

Customers, invoices, invoice payments, credits, refunds, reversals, sales reports, and document/PDF behavior have backend evidence. Customers have a dedicated Web surface and BASE-03 tests confirm customer creation is terminal. Invoice lifecycle support is materially present, but the complete browser lifecycle and post-action destination remain runtime-unverified. Quotation is not a current Sales capability.

## 10. Customer Findings

The verified static chain is:

`Sales → Customers → customer.create handler → API client → customer route/store → customer list/context → END`

The action-contract tests explicitly reject an automatic Invoice handoff. This is **KEEP / COMPLETE** for the statically established contract. Browser DOM and final URL verification remain open.

## 11. Invoice Findings

The backend and client expose create, update, finalize, archive, restore, payment, payment link, sharing/document, and correction-related capabilities. The Web invoice page and dashboard handlers consume those methods. Draft, issue/finalize, payment, archive/restore, and correction actions are distinct in tests and action contracts.

The remaining gap is not the absence of invoice primitives. It is end-to-end surface completeness: explicit detail/context destinations, consistent correction entry points, and runtime proof of failure/retry/idempotency behavior.

## 12. Quotation Findings

No quotation entity, persistence collection, lifecycle, numbering, API route, document/PDF flow, conversion action, Web page, or Mobile page was found. `action-contract.js` contains a future `quotation.create` contract, which is design intent rather than implementation.

Reusable: customer/item/document primitives, numbering patterns, non-posting action contract, and explicit conversion boundary. Must be built: quotation entity, persistence, lifecycle, numbering, page, detail, document handling, conversion endpoint, permissions, tests, and Mobile parity.

## 13. Purchases Findings

Vendors, PO/WO, Vendor Bills, vendor payments, credits, refunds, and purchase reporting have backend evidence. Vendor creation is terminal and statically covered. PO/WO and Vendor Bill creation do not automatically launch payment, Expense, or Accounting navigation; accounting side effects remain backend effects.

The current Purchases group is a valid canonical owner, but the surface is uneven: PO/WO and Vendor Bill flows share document/dashboard machinery, while a future Expense workflow must be separate.

## 14. Vendor Findings

Vendor creation follows:

`Purchases → Vendors → vendor.create handler → API client → vendor route/store → vendor list/detail → END`

This is **KEEP / COMPLETE** at the static contract level. Runtime browser destination and tenant isolation remain unverified.

## 15. PO/WO Findings

PO/WO creation and issue are represented in the invoice editor and mobile purchase route. The backend distinguishes purchase issue from invoice finalization. PO/WO is a source for reporting and Vendor Bills, but the dedicated Web detail/edit/attachment/source relationship surfaces are not all independently exposed.

Classification: **KEEP / PARTIAL** with later **EXPOSE** work if dedicated operational pages are required by target architecture.

## 16. Vendor Bill Findings

The accepted Vendor Bill exposure includes list, create, detail lookup, edit, posting/accounting behavior, and payment API support. Static tests confirm Purchases ownership, API reuse, workspace context, terminal create behavior, and no automatic payment handoff.

Remaining gaps:

- list and create are more clearly exposed than a complete dedicated detail context;
- attachment/document exposure is not proven as a first-class Vendor Bill surface;
- PO/WO source relationship and reporting/accounting drilldown are distributed;
- payment success/failure destination is not browser-runtime verified;
- Mobile has API/action coverage but no equivalent dedicated Vendor Bill page.

Classification: **EXPOSE / PARTIAL**, not rebuild.

## 17. Expense Findings

No dedicated Expense entity, persistence, lifecycle, API, category model, tax treatment, receipt attachment workflow, payment workflow, accounting posting workflow, bank relationship, Web page, or Mobile create page was found. Existing expense-looking metrics and P&L text derive from PO/WO or reporting projections; they must not be called a complete Expense feature.

Reusable authorities: Vendor Bills, Accounting, Banking, GST/TDS, DocumentService, Entitlements, Reporting, and business/workspace scope. New work would still require a real Expense entity/lifecycle, category/tax rules, documents, payment relationship, accounting posting, pages, parity, and acceptance tests.

**Expense readiness: CONDITIONAL.** Prerequisite authorities exist, but the domain workflow is missing. It is not ready for immediate implementation without a separate contract and dependency package, and it is not selected as the next package.

## 18. Accounting Findings

Accounting Summary, chart/account data, ledger drilldown, trial balance, journals, opening balances, periods, close, GST/accounting summaries, and financial reporting routes exist in the backend. The Web consumes them through the dashboard shell and existing client methods without claiming browser authority.

The primary gap is page exposure and ownership clarity: several capabilities are embedded in `#accounting`, some banking/compliance operations are distributed through the same shell, and GL lacks its own page.

## 19. General Ledger Findings

The 3C.7 discovery remains confirmed:

`GET /accounting/general-ledger` → financial reporting/accounting service → ledger/source-event authority → backend capability implemented.

No dedicated Web General Ledger page/handler was found. Account-level ledger drilldown exists and is not equivalent to a canonical GL page.

**General Ledger Web exposure: RECOMMENDED.** It is a useful smallest architectural increment because the backend and authority already exist, the target owner is Accounting, and exposure can reuse the current client/server contract without rebuilding accounting. Recommendation is conditional on 3C.7 acceptance and commit if the new page depends on its ownership markers.

## 20. Trial Balance Findings

`GET /accounting/trial-balance` exists and is rendered from Accounting. It is operationally closer to Accounting than Reports, although the current Web view is embedded in the broader Accounting page. Classification: **KEEP / PARTIAL**; dedicated child-surface separation can wait behind GL exposure and runtime verification.

## 21. AR/AP Findings

AR and AP data are available through report routes and underlying invoice/purchase/Vendor Bill/payment authorities. They are projections, not independent persistence engines. Current Web exposure is report-oriented and not a complete set of operational Accounting child pages. Classification: **EXPOSE / PARTIAL**, with Reports consuming shared authority.

## 22. Reports Findings

AUTH-03 remains preserved. Reports consumes reporting projections and does not become a second accounting engine. Existing report families include P&L, sales, purchases, ageing, GST/TDS, banking/reconciliation, balance sheet, and expense-summary routes.

The main issue is semantic risk: `expense-summary` and P&L text describe PO/WO-derived expenses even though no Expense domain exists. This is a **REWIRE / MISLEADING SURFACE** issue, not evidence of an Expense implementation.

## 23. Banking Findings

Bank accounts, reconciliation match/delete/summary routes, bank book/cash book views, and related reports exist. Banking authority is distinct from Accounting and Reports, but the Web surface is distributed across Accounting, Reports, and advanced workflows.

Classification: **EXPOSE / PARTIAL**. The next Banking package should be considered after GL unless runtime evidence shows a higher-severity reconciliation or tenant-integrity problem.

## 24. Compliance Findings

GST/TDS configuration, compliance rules, obligations, profile dependencies, tax/report routes, and reminders have backend evidence. KYC/profile prerequisites affect paid subscription gates. Compliance is a separate authority and should remain distinct from Accounting calculations and Reports consumption.

Classification: **KEEP / PARTIAL**; the remaining need is canonical page separation and runtime entitlement/profile verification, not a tax-engine rebuild.

## 25. Documents Findings

DocumentService and storage support authoritative metadata, integrity checking, idempotency, business scoping, KYC registry linkage, and archived business-document PDFs. KYC upload/review is the clearest exposed consumer. Invoice/PO archival is supported. Contextual attachment surfaces for Vendor Bills, future Expense, Quotation, and broader compliance workflows are incomplete or not proven.

Classification: **EXPOSE / PARTIAL** wherever the underlying DocumentService capability already exists; no new document authority should be created by a page.

## 26. KYC Findings

AUTH-02 remains consistent: KYC documents are registry-backed through DocumentService, failures fail closed, legacy records are measurable without becoming authoritative, and admin review routes exist. Web consumer exposure is profile/subscription oriented; Mobile supports upload/status. Consumer-facing inspection and browser runtime review flows are not fully verified.

Classification: **KEEP / PARTIAL**, with page/flow gaps only.

## 27. Subscription/Entitlement Findings

Subscription page, checkout, `/subscriptions/me`, cancel, renew, downgrade, paid KYC gates, and entitlement synchronization have backend and Web/Mobile evidence. Server-side entitlement authority is preserved.

Classification: **KEEP / COMPLETE statically; RUNTIME-VERIFY operationally.** Live plan rendering, unauthorized actions, and payment-return destinations require browser verification.

## 28. Business/User Access Findings

Account profile, business profile, onboarding, workspace switching, team access, approval queue, API access, notifications, audit trail, SMTP/payment settings, and subscription flows are represented. The target information architecture is broader than the current mixed dashboard shell.

Findings: duplicate Dashboard/Command Center concepts, business profile exposure split between onboarding/account/workspace, broad `#business-workspace` routing for many child functions, and runtime role/tenant behavior unverified. Classification: **SPLIT / PARTIAL / RUNTIME-VERIFY**.

## 29. Mobile Parity Matrix

| Capability | Web | Mobile | Backend | Parity status |
|---|---|---|---|---|
| Customers | Dedicated page/create/list | Create/list/action route | Yes | PARTIAL |
| Vendors | Dedicated page/create/list | Create/list/action route | Yes | PARTIAL |
| Invoices | Dedicated editor/lifecycle | Create/finalize/archive/restore/payment | Yes | PARTIAL |
| PO/WO | Shared invoice editor/purchase page | Purchase route/issue | Yes | PARTIAL |
| Vendor Bills | Web list/create/detail/payment | API/actions without dedicated equivalent page | Yes | WEB-ONLY surface |
| Expense | No workflow | Metrics only; no create | No dedicated capability | MISSING |
| Quotation | Future/disabled | Disabled tile | No dedicated capability | MISSING |
| Accounting | Summary/books/trial balance/drilldown | Money/reports subset | Yes | PARTIAL |
| Reports | Broad report family | Summary/P&L/trial-balance subset | Yes | PARTIAL |
| Banking | Distributed/partial | Summary/reconciliation API subset | Yes | PARTIAL |
| Compliance | GST/TDS/profile workflows | Profile/status/report subset | Yes | PARTIAL |
| KYC | Upload/profile/admin review | Upload/status | Yes | PARTIAL |
| Documents | KYC/PDF/archive consumers | KYC upload | Yes | WEB-ONLY / PARTIAL |
| Profile | Account/business/subscription | Account/business/subscription | Yes | FULL statically |
| Business switching | Workspace switcher | Active workspace | Yes | PARTIAL |
| Subscription/entitlements | Checkout/lifecycle/gates | Management/status | Yes | PARTIAL |

No Mobile files were modified.

## 30. Eazy Readiness Matrix

| Action/context | Backend action | Stable page owner | Contract | Eazy status |
|---|---|---|---|---|
| Read business/report facts | Yes | Reports/Accounting/operational owners | Authorized context exists | READY as consumer |
| Customer/Vendor create | Yes | Sales/Purchases | BASE-03 stable | Do not expose before explicit action UX is stable |
| Invoice/Vendor Bill mutation | Yes | Sales/Purchases | Action contracts exist | Consumer/action handoff needs explicit design |
| Expense create | No dedicated capability | None | Future contract only | BLOCKED |
| Quotation create/convert | No dedicated capability | None | Future contract only | BLOCKED |
| Banking reconciliation mutation | Yes | Banking not fully canonical Web | Backend route exists | Defer |
| KYC upload/review | Yes | Profile/admin review | AUTH-02 stable | Defer consumer exposure until page ownership is stable |

## 31. Dead/Misleading Navigation

The following are not necessarily broken URLs; they are misleading because the destination is broader than the label or the claimed capability is not a dedicated current surface:

| Label / entry | Actual destination | Classification |
|---|---|---|
| Credit Notes and Refunds — Ledger | `#accounting` | MISPLACED / REWIRE |
| Vendor Credits and Recoveries — Ledger | `#accounting` | MISPLACED / REWIRE |
| Balance Sheet and Cash Flow | `#accounting` rather than dedicated child surface | EXPOSE / REWIRE |
| Bank Book | `#accounting` | MOVE / EXPOSE to Banking |
| Cash Book | `#accounting` | MOVE / EXPOSE to Banking |
| Reconciliation Exceptions | `#reports` | MOVE / EXPOSE to Banking-owned workflow with Reports consumption |
| Opening Balances and Periods — Backend | `#accounting` | BACKEND-ONLY / EXPOSE |
| Quotation action tile | disabled/future | MISSING, correctly not claimed as current |
| Expense report/card language | PO/WO-derived report | MISLEADING / REWIRE |
| Business child settings | broad `#business-workspace` with target selectors | PARTIAL / SPLIT |
| General Ledger | no dedicated navigation item | BACKEND-ONLY |

## 32. Orphaned Backend Capabilities

| Capability | Route/evidence | Authority | Current Web exposure | Classification | Recommended owner |
|---|---|---|---|---|---|
| General Ledger | `GET /accounting/general-ledger` | Financial reporting/accounting ledger | No dedicated page; drilldown only | EXPOSE | Accounting |
| Bank transaction/import family | bank service/routes and reconciliation routes | Banking | Distributed/unclear canonical page | EXPOSE | Banking |
| Reconciliation mutation | `POST/DELETE /bank/reconciliation/matches` | Bank reconciliation | Advanced/report surfaces | EXPOSE | Banking |
| Opening balances | `/accounting/opening-balances` | Accounting governance | Backend/advanced workflow | EXPOSE | Accounting |
| Period controls/year-end | accounting period/year-end services/routes | Accounting governance | Advanced mixed surface | EXPOSE | Accounting |
| KYC review/inspection | `/admin/kyc-review/*` | AUTH-02 + DocumentService | Admin-only surface | KEEP / limited exposure | KYC/admin |
| Document inspection/archive | DocumentService, archive routes | DocumentService | Contextual consumers only | EXPOSE | Documents |
| Team/API/approval governance | business workspace routes | Workspace authority | Broad workspace panel | SPLIT | Business/User Access |

## 33. Orphaned Web Surfaces

| Surface | Evidence | Problem | Classification |
|---|---|---|---|
| GL expectation | Accounting/report labels and backend route | No dedicated Web page/handler | EXPOSE |
| Quotation | Home/mobile tile and action-contract entry | Future label without entity/API/page | MISSING, correctly disabled |
| Expense | report cards/text and mobile metrics | Looks operational but derives from PO/WO; no Expense workflow | REWIRE |
| Bank/Cash Book links | dashboard links to Accounting | Banking owner is obscured | MOVE |
| Reconciliation exceptions | Reports destination | Mutation owner is Banking | MOVE / REWIRE |
| Vendor Bill deep workflow | list/create/detail/payment fragments | Attachments, source relationship, reporting, and final context are distributed | EXPOSE |
| Business child panels | one broad workspace route | Multiple owners hidden behind one surface | SPLIT |

## 34. Duplicate Capability Review

Legitimate multiple consumption exists for Accounting and Reports: Accounting is the operational interpretation; Reports consumes shared reporting projections. That is not duplicate authority.

The risk areas are:

- expense values rendered from PO/WO in Web report logic while backend reporting also exposes expense summaries;
- bank/cash/reconciliation links distributed across Accounting and Reports;
- shared dashboard shell making Accounting, Reports, Banking, Compliance, and Command Center look like one owner.

Classification: **CONSOLIDATE semantics and navigation**, not necessarily backend implementation.

## 35. End-State Review

| Action | Entry | Success | Success destination | Failure | End state | Handoff | Retry/idempotency |
|---|---|---|---|---|---|---|---|
| Customer create | Customers form | Customer record | Customer list/context | Form status/error | Customer exists; user remains Sales | NONE | BASE-03; browser destination unverified |
| Vendor create | Vendors form | Vendor record | Vendor list/context | Form status/error | Vendor exists; user remains Purchases | NONE | BASE-03; browser destination unverified |
| Invoice draft | Invoice editor | Draft invoice | Invoice/editor context | Form error | Draft exists | NONE | Contracted; runtime unverified |
| Invoice finalize | Invoice action | Numbered/issued invoice | Invoice context/list | Action error | Posted/issued invoice | Accounting side effect only | Idempotency key present |
| Invoice payment | Invoice payment action | Payment/accounting event | Invoice context | Payment error | Payment recorded or unchanged | No UI handoff | Backend idempotency; runtime unverified |
| Invoice archive/restore | Invoice action | Archived/restored state | Invoice context/list | Action error | State changed or unchanged | NONE | Contracted |
| Vendor Bill create | Vendor Bill form | Vendor Bill | Vendor Bill list/detail | Form status/error | Bill exists; user remains Purchases | NONE | Contracted; runtime unverified |
| Vendor Bill payment | Bill action | Payment/accounting event | Bill context | Action error | Payment recorded or unchanged | No automatic Payment page | Backend route; runtime unverified |
| KYC upload | Profile/subscription | Registry document | Profile/review context | Upload/validation error | Registry-backed document or unchanged | Explicit review process | Document idempotency |
| Reconcile match | Banking action | Match record | Banking/reconciliation context | Match error | Match exists or unchanged | Accounting projection only | Route exists; runtime unverified |
| Subscription change | Subscription page/checkout | Subscription + entitlement sync | Subscription confirmation/management | KYC/payment/gateway error | Plan state unchanged or activated | Explicit checkout return | Gateway/idempotency; runtime unverified |

## 36. Cross-Process Handoff Matrix

| Handoff | Classification | Evidence |
|---|---|---|
| Customer → Invoice | NONE by default; explicit user action | BASE-03 tests and customer flow |
| Quotation → Invoice | FUTURE | No quotation capability |
| Vendor → PO | EXPLICIT USER ACTION | Separate Purchases actions |
| PO/WO → Vendor Bill | EXPLICIT USER ACTION / backend relationship | Backend purchase/Vendor Bill capability; UI completeness partial |
| Vendor Bill → Payment | EXPLICIT USER ACTION | Payment route; no automatic create handoff |
| Expense → Payment | FUTURE | Expense missing |
| Bank transaction → Reconciliation | EXPLICIT USER ACTION | Banking/reconciliation routes |
| Invoice → Payment | EXPLICIT USER ACTION | Invoice payment action |
| Payment → Accounting | VALID AUTOMATIC SYSTEM EFFECT | Accounting side effect, not UI navigation |
| Document → KYC review | EXPLICIT REVIEW FLOW | AUTH-02/admin review |

No invalid automatic UI handoff was proven by static inspection for customer/vendor/Vendor Bill creation. Runtime confirmation remains required.

## 37. Current Architecture Flow

```text
User
  → shared dashboard navigation
  → hash page or invoice editor
  → mixed Command Center / Accounting / Reports / Banking / Compliance shell
  → existing client methods and routes
  → backend authorities
  → rendered result or status text

Known breaks:
  Accounting label → broad #accounting       [PARTIAL]
  GL route → no dedicated Web surface        [BACKEND-ONLY]
  Bank/Cash links → Accounting shell         [MISPLACED]
  Expense wording → PO/WO-derived metrics    [MISLEADING]
  Quotation tile → disabled future capability [MISSING, correctly gated]
  Business child settings → broad workspace   [SPLIT]
```

## 38. Target Architecture Flow

```text
User
  → canonical domain navigation
  → domain page / child workflow
  → explicit handler
  → centralized API client
  → domain authority / action contract
  → success or failure result
  → canonical context/list/detail destination
  → terminal END or explicit user-selected handoff

Examples:
Sales → Customers → customer.create → Customer authority → Customer context → END
Purchases → Vendor Bills → vendor-bill.create → Vendor Bill authority → Bill context → END
Accounting → General Ledger → ledger.read → Accounting/reporting authority → GL page → END
Banking → Reconciliation → match → Bank reconciliation authority → Match context → END
Sales → Quotation → quotation.convert → explicit financial-document action → Invoice context
```

## 39. Gap Register

| ID | Domain | Gap | Type | Severity | Classification | Recommended remediation |
|---|---|---|---|---|---|---|
| EXP-001 | Accounting | Dedicated GL Web surface absent | EXPOSURE | HIGH | EXPOSE | Build GL page over existing route |
| EXP-002 | Banking | Canonical Banking page ownership incomplete | EXPOSURE/OWNERSHIP | HIGH | EXPOSE/MOVE | Map bank accounts, transactions, reconciliation |
| FLOW-001 | Vendor Bills | Detail/payment/document/source end states distributed | FLOW | HIGH | EXPOSE | Complete dedicated Bill context without rebuild |
| FLOW-002 | Invoice lifecycle | Browser terminal destinations not proven | RUNTIME | HIGH | RUNTIME-VERIFY | Browser trace create/finalize/pay/archive/restore |
| OWN-001 | Dashboard | Shared shell obscures domain ownership | OWNERSHIP | MEDIUM | SPLIT | Separate child-page ownership markers/routes |
| NAV-001 | Accounting links | Bank/Cash/Reconciliation labels land on broad pages | NAVIGATION | MEDIUM | MOVE/REWIRE | Route to Banking owner |
| NAV-002 | Reports wording | Expense/P&L wording implies Expense domain | NAVIGATION | MEDIUM | REWIRE | State PO/WO-derived reporting accurately |
| CAP-001 | Expense | Dedicated domain workflow absent | CAPABILITY | HIGH | BUILD | Separate future Expense package |
| CAP-002 | Quotation | Dedicated domain workflow absent | CAPABILITY | HIGH | BUILD | Separate non-posting Quotation package |
| DOC-001 | Documents | Contextual attachment exposure incomplete | EXPOSURE | MEDIUM | EXPOSE | Add consumer surfaces later |
| PAR-001 | Mobile | Vendor Bill, Banking, Documents, Accounting parity partial | PARITY | MEDIUM | EXPOSE | 3F-MOB after Web stabilization |
| PAR-002 | Eazy | Underlying ownership not stable for mutations | PARITY | MEDIUM | RUNTIME-VERIFY | Defer action exposure |
| RUN-001 | Web | Final URL/hash/DOM/network behavior unverified | RUNTIME | HIGH | RUNTIME-VERIFY | Browser acceptance suite |
| RUN-002 | Access | Live role/entitlement/tenant isolation unverified | RUNTIME | CRITICAL | RUNTIME-VERIFY | Authorized browser matrix |
| TEST-001 | Flow | Static tests do not cover all page end states | RUNTIME | MEDIUM | RUNTIME-VERIFY | Add acceptance requirements to future packages |

## 40. Remediation Buckets

### A. MOVE

Move bank/cash book and reconciliation entry points toward Banking ownership. Move corrections toward explicit Sales/Purchases source contexts where appropriate. The capability exists; the current label or owner is broad or misleading.

### B. REWIRE

Rewire expense wording to say PO/WO-derived reporting, clarify P&L source semantics, and make Vendor Bill/payment/source relationships explicit. No authority rebuild is justified.

### C. EXPOSE

Expose General Ledger, Banking child surfaces, Vendor Bill deep workflow, contextual documents, and selected Accounting child pages over existing authorities.

### D. BUILD

Build Expense and Quotation only as new domain workflows. Their backend/domain chains are not present merely because reports, invoice primitives, or future action-contract entries exist.

### E. CONSOLIDATE

Consolidate ownership semantics where Accounting, Reports, Banking, Compliance, and Command Center share the dashboard shell. Preserve shared reporting projections; do not duplicate calculation engines.

### F. SPLIT

Split broad Accounting/advanced/workspace shells into canonical child workflows where a label currently hides multiple owners.

### G. RETIRE

No immediate retirement is authorized. Candidate obsolete compatibility surfaces include future/placeholder labels only after replacement and acceptance; current audit does not delete or disable them.

### H. RUNTIME-VERIFY

Verify browser destinations, DOM visibility, network request sequence, role/entitlement rendering, tenant isolation, retry behavior, and cross-process navigation before declaring flow completion.

## 41. Runtime Verification Register

Static evidence cannot safely establish:

- final browser hash/URL after customer, vendor, invoice, Vendor Bill, payment, KYC, reconciliation, and subscription actions;
- DOM visibility and whether hidden sections are actually reachable for each role;
- exact network sequence and absence of unexpected mutation on page load;
- post-action page state and refresh consistency;
- browser tenant/workspace isolation;
- dynamic role and entitlement rendering;
- gateway return and subscription activation behavior;
- browser retry behavior after API failure;
- whether Mobile and Web display the same server-authoritative result;
- live KYC upload/review inspection and document download behavior;
- live reconciliation match/delete terminal state;
- whether broad dashboard navigation creates user confusion in actual use.

These remain **UNVERIFIED**, not failures.

## 42. Test Coverage Review

| Contract family | Coverage |
|---|---|
| AUTH-01 persistence authority | GOOD STATIC COVERAGE |
| AUTH-02 KYC/document authority | GOOD STATIC COVERAGE |
| AUTH-03 reporting authority | GOOD STATIC COVERAGE |
| BASE-03 action/idempotency semantics | GOOD STATIC COVERAGE |
| Customer/Vendor terminal creation | GOOD STATIC COVERAGE |
| Vendor Bill Web ownership/API reuse | GOOD STATIC COVERAGE |
| Accounting ownership separation | GOOD STATIC COVERAGE |
| Invoice/Vendor Bill browser end states | PARTIAL STATIC COVERAGE; RUNTIME ONLY for final destination |
| Banking Web ownership | PARTIAL STATIC COVERAGE |
| Mobile parity | PARTIAL STATIC COVERAGE |
| Entitlement/role/tenant browser behavior | RUNTIME ONLY |
| Quotation/Expense workflows | NO COVERAGE for implementation because capabilities are missing |

Validation performed: focused architecture/action suite **43 passed, 0 failed**; `npm run lint` passed; `npm run mobile:check` passed (`8/8`); `git diff --check` passed with only existing line-ending warnings.

## 43. Expense Readiness

**EXPENSE READINESS: CONDITIONAL**

Satisfied prerequisites: Vendor Bill ownership, Accounting ownership, Banking authority, GST/TDS/compliance services, DocumentService, reporting authority, entitlements, and workspace scoping.

Missing prerequisites: Expense entity and persistence, lifecycle/status model, category/tax treatment, receipt attachment workflow, payment relationship, accounting posting contract, page ownership, Mobile parity, and acceptance tests.

Reusable components: existing authorities and action/idempotency patterns. New components: Expense domain contract and workflow surfaces. Timing: after Web ownership is stabilized and after a dedicated Expense design/build package is selected; not the next package.

## 44. Quotation Readiness

**QUOTATION READINESS: BLOCKED**

No current entity, persistence, API, lifecycle, numbering, document handling, conversion, Web page, or Mobile page exists. Invoice primitives and a future action-contract entry are reusable patterns only. Quotation requires a non-posting domain workflow and explicit conversion action before it can be considered ready.

## 45. General Ledger Exposure Decision

**GENERAL LEDGER WEB EXPOSURE: RECOMMENDED**

The backend capability and authority already exist, the target owner is clear, account-level drilldown demonstrates demand, and a dedicated page is a smaller and safer increment than building Expense or Quotation. The recommendation is conditional on formal acceptance/commit of 3C.7 where the package depends on its ownership markers.

## 46. Dependency Graph

```text
AUTH-01 / AUTH-02 / AUTH-03 / BASE-03
                 ↓
      3D-WEB-01 + 3E-PUR-01
                 ↓
     3C.7 Accounting ownership
          (currently uncommitted)
                 ↓
      GL Web exposure (selected)
          ↙              ↘
 Banking child surfaces   Vendor Bill deep exposure
          ↓                    ↓
 Web stabilization → Mobile parity → Eazy consumer/action parity
          ↓
 Expense build (conditional)
          ↓
 Quotation build (separate; non-posting then explicit conversion)
```

## 47. Recommended Package Sequence

1. Accept and commit the uncommitted 3C.7 accounting ownership boundary.
2. Expose General Ledger as a dedicated Accounting Web child surface.
3. Complete Banking page ownership and reconciliation flow exposure.
4. Complete Vendor Bill detail, documents, source relationship, payment, and accounting drilldown surfaces.
5. Perform Web runtime flow verification and stabilize page ownership.
6. Drive Mobile parity from the verified Web capability matrix.
7. Stabilize Eazy consumption/action contracts after owners are canonical.
8. Build Expense as a new domain workflow only after its contract is accepted.
9. Build Quotation as a separate non-posting workflow with explicit conversion.

## 48. Next Package Selection

**Exactly one recommended next package: General Ledger Web exposure.**

Scope for the later implementation package: dedicated Accounting navigation/page, reuse `GET /accounting/general-ledger` and existing client/reporting authority, account/date/filter controls already supported by the backend, explicit success/failure states, and no browser-side ledger calculation.

Why alternatives wait:

- Banking has broader ownership and runtime questions; it should follow a clear first child-surface pattern.
- Vendor Bill is accepted but needs a larger detail/document/source review than the smallest increment.
- Expense and Quotation require genuinely missing domain workflows.
- Mobile and Eazy should follow Web ownership stabilization.
- Navigation cleanup alone is cosmetic and would not expose a backend capability.

This selection is **CONDITIONAL on 3C.7 final acceptance and commit** if the new GL surface relies on its uncommitted dashboard ownership markers.

## 49. Stop Conditions

Stop the next implementation package if:

- 3C.7 is not accepted/committed when required by dependency;
- the GL route cannot return a scoped authoritative result;
- a dedicated page would calculate or persist ledger values in the browser;
- the route/client contract is found to be obsolete at runtime;
- role/entitlement or tenant isolation fails;
- the implementation expands into Banking, Expense, Quotation, Mobile, or Eazy changes;
- browser runtime proves the assumed success/failure end state is wrong;
- an existing authority would be duplicated rather than consumed.

## 50. Final Verdict

The repository passes the read-only architectural discovery gate with material exposure and flow gaps recorded. The backend is substantially richer than the current canonical Web page tree. The main immediate opportunity is to expose General Ledger properly, followed by Banking and Vendor Bill child-surface completion. Expense and Quotation are not hidden implementations; they are future builds.

No production code, tests, Android, Mobile, Eazy, navigation, migrations, staging, commits, or unrelated artifacts were modified by this gate. The only audit artifact created is this report.

## Terminal Summary

BACKEND CAPABILITIES REVIEWED: **40 capability families**

FULLY EXPOSED: **12**

PARTIALLY EXPOSED: **15**

BACKEND-ONLY: **7**

MISPLACED: **3**

DUPLICATED: **1 semantic duplication risk; no duplicate authority proven**

GENUINELY MISSING / BUILD: **2 — Expense and Quotation**

RUNTIME-VERIFY: **10 material flow/access conclusions**

TOP EXPOSURE GAPS:

- Dedicated General Ledger Web page
- Canonical Banking accounts/transactions/reconciliation surfaces
- Vendor Bill deep detail, document, source, reporting, and accounting-drilldown exposure
- Contextual DocumentService consumers

TOP FLOW GAPS:

- Browser success/failure/end-state verification for invoice and Vendor Bill lifecycle actions
- Broad Accounting/Reports/Banking destinations that hide canonical ownership
- Workspace/role/entitlement runtime behavior
- Expense wording that implies a domain workflow which does not exist

EXPENSE READINESS: **CONDITIONAL**

QUOTATION READINESS: **BLOCKED**

GENERAL LEDGER WEB EXPOSURE: **RECOMMENDED**

NEXT RECOMMENDED PACKAGE: **General Ledger Web exposure, conditional on 3C.7 acceptance and commit**

REPORT: `docs/eazinvoice-remediation-blueprint/41-page-flow-exposure-completeness-gate.md`

FINAL VERDICT:

**PHASE 3C PAGE & FLOW EXPOSURE COMPLETENESS GATE — COMPLETE**
