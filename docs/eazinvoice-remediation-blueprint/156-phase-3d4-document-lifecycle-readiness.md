# Phase 3D.4 — Document Detail and Lifecycle Presentation Readiness

**Mode:** Read-only architecture and gap review  
**Baseline:** `134ac8c57149b450e1602d3aacec9d0e655b02a1`  
**Branch:** `main`  
**Repository:** `C:\Users\Jess\Documents\eazinvoice`

## Verdict

**READY FOR NARROW WEB IMPLEMENTATION**

The repository has the relevant Invoice, Purchase Order/Work Order, and Vendor Bill backend authorities. The remaining gap is Web exposure: the current product is primarily list/create/editor oriented and does not provide consistent, deep-linkable document detail and lifecycle presentation. No backend or accounting prerequisite was found for a first Web package.

The three domains should not be implemented as one undifferentiated change. The recommended first package is:

**3D-WEB-02A — Invoice Detail and Lifecycle Presentation**

It should establish the reusable document-detail pattern and cover the financially richest document first. Purchase Order/Work Order and Vendor Bill can then consume the same pattern in separately accepted packages.

## Baseline and evidence

The working tree was inspected without staging or modifying application code. The repository reported:

- `HEAD == origin/main == 134ac8c57149b450e1602d3aacec9d0e655b02a1`
- branch `main`
- no staged files
- the previously preserved Android modification and unrelated artifacts were not part of this review

Relevant prior evidence was cross-checked against the current source, including Reports 43, 153, 154, and 155. Report 43 already classified Sales and Purchase deep exposure as partial Web gaps rather than missing backend domains.

## Current responsibility map

| Area | Current Web owner | Finding |
|---|---|---|
| Invoice creation/editor | `apps/web/invoice.html` + `apps/web/invoice.js` | Shared creation workflow with invoice payment panel, preview, draft save, finalize/create, email and payment-link actions. |
| Invoice list/summary | `apps/web/dashboard.html` + `apps/web/dashboard.js` | Dashboard list and modal actions exist, but no dedicated document-detail route or uniform history/detail surface was found. |
| Purchase Order / Work Order creation | Shared `invoice.html`/`invoice.js` with `?type=po` | Creation and issue are represented, but the Web surface is still a shared editor/list flow rather than a dedicated detail/lifecycle experience. |
| Purchase Order / Work Order list | Dashboard Purchases surface | List/summary and email actions exist; a dedicated detail/deep-link presentation is not established. PO/WO payment recording is explicitly disabled by the backend contract. |
| Vendor Bill creation/list/edit/payment | Dashboard Purchases/Vendor Bills surface | Create, draft editing, list rendering, and a backend payment route are exposed. The list card is not a full detail, history, source, or accounting drill-down. |
| Banking/accounting authority | Existing accepted backend and Web surfaces | Must remain backend-owned; document presentation must not calculate or post financial state. |

## Backend authority review

### Invoice

The API client and server expose:

- list and create: `GET /invoices`, `POST /invoices`
- detail: `GET /invoices/:id`
- draft update: `PATCH /invoices/:id`
- finalization: `POST /invoices/:id/finalize`
- archive/restore: `POST /invoices/:id/archive`, `POST /invoices/:id/restore`
- payment: `POST /invoices/:id/payments`
- payment link: `POST /invoices/:id/payment-link`
- PDF, archived PDF, email and WhatsApp actions

The server also resolves the canonical outstanding amount before legacy invoice payment recording. Therefore the Web package must consume returned authoritative fields and must not reintroduce client-side balance or lifecycle decisions.

### Purchase Order / Work Order

The API client and server expose:

- list and create: `GET /purchase-orders`, `POST /purchase-orders`
- detail: `GET /purchase-orders/:id`
- draft update: `PATCH /purchase-orders/:id`
- issue: `POST /purchase-orders/:id/issue`
- PDF, archived PDF and email actions

The server explicitly returns a controlled `410` for PO/WO payment recording. A Web detail package must present that capability boundary accurately and must not invent PO payment behavior or silently convert a PO/WO into a Vendor Bill.

### Vendor Bill

The API client and server expose:

- list and create: `GET /vendor-bills`, `POST /vendor-bills`
- detail: `GET /vendor-bills/:id`
- draft update: `PATCH /vendor-bills/:id`
- payment: `POST /vendor-bills/:id/payments`

The current Web list renders vendor, dates, total, paid amount, balance, payment status, item count, and draft editing. It does not yet expose a consistent detail view, lifecycle history, source-PO relationship, document actions, or accounting/payment drill-down.

## Page → action → authority → result → end-state review

| Flow | Current status | Gap classification |
|---|---|---|
| Invoice list → open a specific invoice → authoritative detail | List exists; no uniform dedicated detail/deep-link flow confirmed | Incomplete Web exposure |
| Invoice detail → edit draft/finalize/archive/restore | Backend actions exist; editor/dashboard actions exist, but no single detail state surface is established | Incomplete presentation |
| Invoice detail → record payment/payment link | Backend and dashboard/editor actions exist | Existing authority, inconsistent destination/detail presentation |
| Invoice detail → show outstanding/payment history/linked financial effects | Some payment summary is rendered; a complete authoritative history/drill-down is not exposed as a dedicated flow | Incomplete Web exposure |
| PO/WO list → open detail → issue/email/PDF | List and issue/email/PDF authorities exist; dedicated detail flow is missing | Incomplete Web exposure |
| PO/WO → payment | Backend deliberately rejects this route with `410` | Correctly unsupported; must remain explicit |
| Vendor Bill list → open detail → edit draft | List and draft edit exist; detail is embedded in a list card | Incomplete Web exposure |
| Vendor Bill detail → pay → updated payable state | Backend payment authority exists; current Web does not provide a dedicated detail terminal state | Incomplete Web exposure |
| Vendor Bill detail → source PO/accounting/document history | Backend fields/routes may support parts of the data, but no complete Web flow is exposed | Partial / requires contract mapping before implementation |

## Classification of meaningful capabilities

| Capability | Classification | Explanation |
|---|---|---|
| Invoice backend lifecycle | Properly exposed to API, partially exposed to Web | The authorities exist and are routed, but the user-facing detail/end-state presentation is fragmented. |
| Invoice payment and payment request actions | Proper backend authority, incomplete Web detail flow | Payment must remain a backend action; the missing piece is contextual presentation and terminal refresh. |
| PO/WO backend lifecycle | Properly exposed to API, partially exposed to Web | Draft, issue, detail, document and email routes exist; the shared editor/list does not constitute a full detail surface. |
| PO/WO payment | Correctly unavailable | The server explicitly blocks it; no Web implementation should imply otherwise. |
| Vendor Bill backend lifecycle | Properly exposed to API, incomplete Web exposure | GET detail and PATCH/payment authorities exist, but the Web is list/create/edit centered. |
| Vendor Bill source/accounting/document drill-down | Missing as a complete Web flow; backend dependency to verify per field | Do not invent links or derive accounting data in the browser. |
| Quotation and Expense | Genuinely deferred domains | Prior accepted architecture records these as unavailable; they are outside 3D-WEB-02. |

## Recommended package: 3D-WEB-02A

### Scope

Build a dedicated, deep-linkable Invoice detail/lifecycle presentation on top of existing authorities. It should:

1. Load a single Invoice through the authenticated, business/workspace-scoped `GET /invoices/:id` authority.
2. Present server-returned status, totals, credit-adjusted outstanding amount, payments, payment-request state, documents and available actions.
3. Make draft versus finalized/archived behavior explicit and disable actions according to server state.
4. Route existing actions to their current backend authorities: update, finalize, archive/restore, record payment, payment link, PDF and email where supported.
5. Return each action to a clear result/end state by reloading authoritative Invoice state; do not patch financial balances locally as authority.
6. Support a stable URL/deep link and safe loading, empty/not-found, authorization, error and retry states.
7. Reuse the structure for later PO/WO and Vendor Bill detail packages without coupling their lifecycles.

### Candidate files to inspect before implementation

The exact implementation boundary must be discovered and reported by the implementation phase, but the likely Web-only boundary is:

- `apps/web/dashboard.html` and/or a new Web document-detail HTML surface
- `apps/web/dashboard.js` and/or a new document-detail module
- `apps/api/src/client.js` only if an existing client method is missing; no new server authority is expected
- focused Web tests for Invoice detail/lifecycle navigation and action contracts
- one implementation report; the later acceptance report remains outside the implementation commit unless explicitly approved

No file is approved for commit by this readiness report.

### Explicit exclusions

- no accounting, Store, Payment, Allocation, Invoice balance, or PaymentRequest changes
- no new Invoice lifecycle transitions
- no new payment, refund, credit-note, reconciliation, or ledger authority
- no browser-side calculation of authoritative totals, outstanding, tax, payment allocation, or accounting values
- no PO/WO payment behavior; preserve the backend `410` boundary
- no Vendor Bill accounting redesign
- no Quotation, Expense, Mobile, Eazy, notification, or visual redesign package
- no authentication behavior changes
- no PostgreSQL configuration, migration, or runtime-verification changes

## Later document packages

After 3D-WEB-02A is independently accepted, the next smallest packages should be selected from evidence:

1. **3D-WEB-02B — Purchase Order/Work Order detail and issue/document presentation**, preserving the explicit no-payment boundary.
2. **3D-WEB-02C — Vendor Bill detail, payment result, and source/document/accounting presentation**, only after exact backend field/link contracts are confirmed.

Combining all three now would make acceptance harder and could blur Invoice, purchasing, and payable lifecycle rules.

## Acceptance criteria for 3D-WEB-02A

- authenticated Invoice deep link loads only the selected business/workspace record;
- missing, unauthorized, archived and malformed identifiers fail safely;
- server-returned financial values are displayed without client-derived replacement authority;
- draft, issued/finalized, paid/part-paid, archived and restored states show only contract-valid actions;
- finalize/archive/restore/payment/payment-link actions use the existing endpoints and do not create duplicate browser-side effects;
- successful actions reload or receive authoritative result state and present a clear terminal outcome;
- payment history and outstanding display remain consistent with backend values after refresh;
- no browser callback or UI action can create accounting state outside existing backend authority;
- tenant/business/workspace isolation is preserved;
- loading, empty, error, not-found and retry states are covered;
- stable navigation/deep-link behavior is tested;
- focused Web tests, relevant regression tests, lint and build pass;
- browser/responsive runtime verification remains separately reported if unavailable.

## Existing open gates carried forward

This readiness review does not close:

- PostgreSQL persistence/reload verification;
- multi-process concurrency verification;
- test-role isolation verification;
- browser/responsive runtime verification;
- Render production deployment and live signup/payment verification.

These limitations do not block this Web-only readiness package, but they remain release gates for production financial workflows.

## Final decision

**READY FOR PHASE 3D IMPLEMENTATION**

Proceed with **3D-WEB-02A — Invoice Detail and Lifecycle Presentation** as the smallest safe package. Re-run architecture selection after its acceptance rather than assuming PO/WO and Vendor Bill can be bundled without separate contract verification.
