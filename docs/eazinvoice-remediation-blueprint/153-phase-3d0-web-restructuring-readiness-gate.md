# Phase 3D.0 — Web Restructuring Readiness and Scope Gate

## Mode and baseline

Read-only architecture review. No application code, database, configuration, staging, commit, push, deployment, or PostgreSQL changes were performed.

```text
branch      main
HEAD        c03dab38f030e61a112ff16c105855ba840a0f3a
origin/main c03dab38f030e61a112ff16c105855ba840a0f3a
```

The pre-existing `android/app/build.gradle` modification and unrelated untracked artifacts were preserved.

## Original Phase 3D scope

The original blueprint defines Phase 3D as Web structure and flow restructuring, not a visual redesign or a new financial backend. Its relevant work items are:

- separate Account, Business Profile, Workspace, Dashboard, and operational ownership;
- normalize navigation/page authorities;
- preserve Invoice and Purchase Order lifecycle authority while improving exposure;
- make Customer/Vendor and cross-process handoffs explicit;
- move Accounting governance and Banking operations to their correct owners;
- preserve server-side action, authorization, idempotency, and financial authorities;
- defer Expense and Quotation domain construction to the later operational-surface phase.

The dependency graph confirms that Phase 3D consumes the accepted Phase 3C authority and shared action contracts. It must not reopen those authorities.

## Current Web responsibility boundaries

| Area | Current owner | Assessment |
|---|---|---|
| Authentication and signup | `auth.html` / `auth.js` | Separate identity surface; do not change in this package |
| My Account | `access.html` / `access.js` | Profile, business identity, and subscription entry point; structurally separate |
| Account settings | `account-settings.html` / `account-settings.js` | Workspace administration, team, API-key, and configuration controls; distinct but overlaps Business Workspace presentation |
| Business Profile | Dashboard `#business-profiles` and My Account Business Profile | Capability exists, but ownership and deep-link relationship need one canonical rule |
| Workspace/Governance | Dashboard `#business-workspace` | Correct business-side owner for teams, approvals, gateway, compliance, notifications, and audit |
| Command Center | Dashboard `#home`, `#ai-agent`, and admin operations | Summary/AI/admin surface, not an operational ledger owner |
| Sales | Dashboard invoices/customers plus `invoice.html` | Backend authority is correct; lifecycle/detail exposure remains partial |
| Purchases | Dashboard purchase orders/vendors/vendor bills plus shared invoice editor | Backend authority is correct; PO/Bill detail and source-flow exposure remain partial |
| Accounting | Dashboard `#accounting` and `#general-ledger` | Summary, chart, trial balance, GL, and financial read authority are correctly owned |
| Banking | Dashboard `#banking` | Canonical operational page now exists and reuses `/bank/*` authorities |
| Reports | Dashboard report surfaces and report APIs | Analytical projection owner; must not become a mutation owner |

## Workflow placement and authority alignment

| Workflow | Current placement | Result |
|---|---|---|
| Create Invoice | Sales navigation → `invoice.html` | Correct placement; preserve server Invoice authority |
| Receive Payment | Invoice/Payments flow and accepted Payment/PAY-ATOMIC authority | Correct domain placement; browser must remain non-authoritative |
| Create Purchase Order / Work Order | Purchases navigation → `invoice.html?type=po` | Correct domain placement, but shared editor/deep lifecycle needs explicit continuation |
| Create Quotation | No executable route; “Coming Later” state | Correctly not exposed as a false capability; remains deferred to a later domain package |
| Banking/Reconciliation | Banking navigation → `#banking` and `/bank/*` | Canonical page exists; old ownership links remain |
| Bank Book / Cash Book | Banking navigation still points to `#accounting` | Misplaced surface; should resolve under Banking or be explicitly labelled as Accounting read-only ledger views |
| Reconciliation exceptions | Current accepted tests require no Reports-owned reconciliation link | Banking ownership is correct; preserve this boundary |
| Accounting governance | Advanced Workflows | Acceptable as an admin/governance surface for now; not part of the first package unless navigation review proves a concrete wrong-owner path |

## Confirmed gaps

### 1. Navigation ownership is still inconsistent

The Web tree contains a canonical Banking page, but `Bank Book` and `Cash Book` still navigate to `#accounting`. This creates an avoidable split between Banking operations and Accounting presentation. The first package should resolve the destination and label semantics without changing ledger calculations.

### 2. Identity and workspace settings need one canonical entry rule

`access.html`, `account-settings.html`, dashboard Business Profile, and Business Workspace all exist. They are not proven duplicate financial authorities, but the user-facing ownership is distributed. The first package should define which controls belong in My Account, which belong in Business Workspace, and which links are canonical. It must reuse existing APIs.

### 3. Sales and Purchases flows remain structurally partial

Invoice, Purchase Order/Work Order, and Vendor Bill capabilities exist, but detail, document, source-link, and terminal-state exposure is not uniformly explicit. These are follow-on flow packages, not reasons to redesign the backend now.

### 4. Expense and Quotation remain intentionally unavailable

No direct Expense domain or non-posting Quotation lifecycle should be invented during Phase 3D. Their absence is an explicit product boundary, not a navigation bug.

## Backend authority alignment

Static inspection confirms the Web generally delegates to centralized API clients and existing server authorities. Relevant accepted boundaries remain intact:

- Invoice amounts, balances, payments, allocation, and accounting effects remain server-owned.
- Banking match/unmatch calls existing backend reconciliation operations and does not post or reverse journals in the browser.
- General Ledger renders server-provided debit, credit, and running-balance values.
- Provider settlement and Input GST remain accounting authorities; Web screens are projections or operational controls only.
- Business/workspace parameters are passed through existing scoped client/server paths.

No Phase 3D package should introduce browser accounting calculations, a second persistence authority, direct journal mutation, or client-side payment completion.

## Responsive and component assessment

The Web app has a shared stylesheet/design-system layer, common dashboard shell, shared navigation helpers, reusable form/card/table patterns, and responsive CSS. The current structure is primarily a large dashboard with hash-based sections plus separate identity, invoice, subscription, and public-payment pages.

This is sufficient for controlled restructuring. A first package should improve ownership and routing using existing shell/components. It should not begin a visual rebrand, replace the design system, or split the dashboard into many new pages without an independently selected boundary.

## Recommended first implementation package

### `3D-WEB-01 — Web Page and Navigation Ownership Normalization`

Implement the smallest structural correction that makes identity, workspace, Sales, Purchases, Accounting, Banking, and Reports ownership unambiguous.

#### Expected implementation surfaces

- `apps/web/dashboard.html` — navigation labels, destinations, ownership metadata, and operational grouping.
- `apps/web/dashboard.js` — page/deep-link handling and any existing redirect/entry behavior required by the corrected ownership.
- `apps/web/nav.js` — global search/navigation destinations, if affected by the same ownership rule.
- `apps/web/access.html` / `apps/web/access.js` and `apps/web/account-settings.html` / `apps/web/account-settings.js` — only where required to establish canonical Account versus Business Workspace links; do not redesign forms.
- A focused ownership/navigation test file, likely under `tests/`.
- A completion report after implementation and independent acceptance.

Exact files must be confirmed from the implementation diff; this gate does not authorize staging or code changes.

#### Required behavior

- Bank Book and Cash Book must have an explicit, documented owner and must not misleadingly appear as Banking actions under Accounting.
- Banking and reconciliation entry points must resolve to the canonical Banking surface.
- Account/Profile links must remain identity-owned; business configuration, team, approvals, gateway, notifications, and audit must remain workspace-owned.
- Invoice and payment actions remain under Sales/Invoice flows.
- Purchase Order/Work Order and Vendor Bill actions remain under Purchases.
- Reports remains read-only analytical projection.
- Unsupported Expense and Quotation capabilities remain visibly unavailable rather than routed to Invoice or Purchase flows.
- Deep links, refreshes, loading/error/empty states, and responsive navigation must remain intact.

## Dependencies

- Accepted Phase 3C baseline and server-side financial authorities.
- Existing shared action/idempotency contracts.
- Existing API client and workspace/business scoping.
- Current Web navigation and dashboard tests.

No database migration, accounting correction, settlement correction, authentication change, or new backend route is a dependency for this package.

## Explicit exclusions

- No visual redesign or design-system replacement.
- No changes to Payment, Allocation, A/R, Customer Advance, Settlement, Input GST, Banking reconciliation, or Accounting authority.
- No Expense or Quotation implementation.
- No mobile or Eazy parity implementation.
- No authentication behavior changes.
- No browser-side accounting, payment, reconciliation, or balance calculation.
- No PostgreSQL configuration, migration, persistence cutover, or production deployment.

## Independent acceptance criteria

- Every primary navigation item resolves to the declared owning surface.
- Bank Book/Cash Book ownership is unambiguous and no longer creates a false Banking-versus-Accounting split.
- Banking import, match, unmatch, and summary actions still call only existing scoped backend authorities.
- Account, Business Profile, Workspace, and Subscription links do not expose duplicate or conflicting mutation paths.
- Invoice payment and Purchase Order/Vendor Bill actions retain their existing server authority and terminal-result behavior.
- No unsupported Expense or Quotation route is accidentally enabled.
- Tenant/business/workspace scope is preserved across all modified links and actions.
- Browser code performs no financial calculations or direct journal operations.
- Existing navigation, action-contract, Banking, GL, Vendor Bill, authentication, and accounting regressions pass.
- Browser runtime verification, PostgreSQL persistence/reload, multi-process concurrency, test-role isolation, and production deployment remain separately reported rather than inferred as passed.

## Outstanding runtime verification

Carry forward without reopening Phase 3C:

- PostgreSQL persistence/reload.
- Multi-process PostgreSQL concurrency.
- PostgreSQL test-role isolation.
- Browser runtime verification of navigation, role/entitlement behavior, tenant switching, and terminal states.
- Production Render deployment and live financial-flow verification.

## Report

`docs/eazinvoice-remediation-blueprint/153-phase-3d0-web-restructuring-readiness-gate.md`

## Final verdict

**READY FOR PHASE 3D IMPLEMENTATION**

The recommended first package is **3D-WEB-01 — Web Page and Navigation Ownership Normalization**. It is a read/write Web-structure package only and must preserve all accepted Phase 3C authorities.
