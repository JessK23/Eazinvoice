# Phase 3D.8 — Purchase Order / Work Order Detail and Lifecycle Readiness

## Final verdict

**READY WITH EXPLICIT EXCLUSIONS**

The repository contains sufficient existing backend authority for a Web-only PO/WO detail and lifecycle presentation package. The next implementation should reuse the shared Purchase Order authority and must not add payment, payable, settlement, Banking, or ledger functionality.

## Baseline

- Branch: `main`
- `HEAD`: `f1603f552d530369994ae2f2cb232d23bcf7a613`
- `origin/main`: `f1603f552d530369994ae2f2cb232d23bcf7a613`
- Staging index: empty
- No source files modified by this readiness review
- Existing Android and unrelated artifacts preserved

## PO backend contract

Purchase Orders and Work Orders use the shared `purchaseOrders` authority. The document type is persisted as `documentType: "po"` or `"wo"`; the same authority calculates items, subtotal, discount, tax, total, currency, dates, vendor/supplier fields, and status.

Relevant source locations:

- `apps/api/src/server.js`: `/purchase-orders` route family;
- `apps/api/src/index.js`: `createPurchaseOrder`, `listPurchaseOrders`, `getPurchaseOrder`, `updatePurchaseOrder`, `issuePurchaseOrder`, `deletePurchaseOrder`;
- `apps/api/src/store.js`: `createPurchaseOrder`, `updatePurchaseOrder`, `issuePurchaseOrder`, `deletePurchaseOrder`;
- `apps/api/src/client.js`: Web client methods for list/create/update/issue/delete/email.

Supported routes:

- `GET /purchase-orders` — workspace-scoped list;
- `GET /purchase-orders/:id` — workspace-scoped detail;
- `POST /purchase-orders` — create draft/PO-WO record;
- `PATCH /purchase-orders/:id` — update a draft through the existing authority;
- `POST /purchase-orders/:id/issue` — issue a draft, with idempotent issued behavior;
- `DELETE /purchase-orders/:id` — delete a draft only;
- `GET /purchase-orders/:id/pdf` and `/archived-pdf` — document output;
- `POST /purchase-orders/:id/email` — existing document email capability.

The canonical identifier is `purchaseOrder.id`. Issued records carry the existing `poCode`/`poNumber`; drafts carry `draftNumber` until issue.

## WO backend contract

Work Orders use the same endpoints and lifecycle as Purchase Orders, with `documentType === "wo"` distinguishing the document. The backend does not expose a separate Work Order API family or separate lifecycle authority. The Web must therefore label the shared record as PO or WO from the persisted document type and must not imply a different financial model.

## PO/WO differences

| Concern | Purchase Order | Work Order |
|---|---|---|
| Authority | Shared `/purchase-orders` resource | Shared `/purchase-orders` resource |
| Type | `documentType: "po"` | `documentType: "wo"` |
| Numbering | Existing PO numbering authority | Same numbering authority, displayed as WO in the UI |
| Items/totals/tax | Shared persisted fields | Shared persisted fields |
| Issue lifecycle | `draft -> issued` | `draft -> issued` |
| Payment/accounting | Not a payable posting | Not a payable posting |

No separate WO status or cancellation contract was found. The implementation must not invent one.

## Supported lifecycle actions

Supported by existing backend authority:

- create a draft;
- edit a draft;
- issue a draft through `POST /purchase-orders/:id/issue`;
- delete a draft through `DELETE /purchase-orders/:id`;
- read, print, email, and inspect an issued record.

Not supported by the current PO/WO authority:

- archive;
- restore;
- cancel/void/close;
- issue reversal;
- supplier payment posting;
- payable settlement;
- payment allocation;
- provider settlement;
- Bank reconciliation;
- ledger posting.

The `/purchase-orders/:id/payments` route exists only as an explicit fail-closed boundary and returns HTTP 410: PO/WO payment recording is disabled. It must not be surfaced as a usable payment action.

## Current Web experience

PO/WO navigation is owned by the Purchases/Payables dashboard surface. `apps/web/dashboard.js` currently:

- lists drafts and issued PO/WO records;
- labels records from `documentType`;
- links records to `/apps/web/invoice.html?type=po&po=<id>`;
- exposes existing issue, delete-draft, print, and email controls according to status and permissions.

The current link opens the shared Invoice/PO creation-editor page through `openPurchaseOrderForEdit`, not a dedicated authoritative detail presentation. Issued records are made read-only by the existing form lock, but the page is still an editor/preview surface and does not provide a coherent PO/WO detail view for:

- persisted status and document type;
- supplier identity and document dates;
- backend item/tax/total fields;
- loading, unavailable, and empty states;
- explicit supported lifecycle actions;
- clear “intent document; no payable posted” semantics.

The current dashboard also derives display payment labels from PO fields in some reporting/list paths. The new detail surface must not turn those labels into a payment or payable authority, and any unsupported payment action must remain absent.

## Workspace and tenant safety

The existing server contract accepts `workspaceOwnerUserId` and `businessId` for list/detail reads and uses `resolveRecordsWorkspaceAccess` for authorization. Create and issue accept established workspace context through the request body/options. Update and delete use the existing workspace-owner context contract and backend visibility checks.

The implementation must follow the Invoice package’s lessons:

- validate an explicit stored workspace against `/business/workspaces`;
- fail closed for stale, revoked, nonexistent, cross-team, or cross-business selections;
- begin no PO/WO financial/document read before context validation;
- snapshot workspace owner, business ID, and record ID for detail loads;
- reject stale responses after workspace changes;
- bind issue/delete actions to an unchanged validated context and expected draft state;
- never fall back silently to another workspace.

No new authorization header or backend contract is required. The existing query/body context fields must be reused exactly.

## Accounting and payment boundary

PO/WO records are intent documents. The current backend explicitly prevents PO/WO payment recording and directs payable work toward Vendor Bills or a future controlled advance-payment workflow. The next Web package must therefore:

- display authoritative PO/WO totals and tax values only as document values;
- avoid deriving payable balances from PO/WO totals;
- avoid showing “paid”, “outstanding”, or “balance due” as settlement authority;
- show payment/accounting as unavailable or not applicable where needed;
- expose no supplier payment, allocation, Customer Advance, settlement, Banking, or journal controls.

This package must not reopen Phase 3C.

## Proposed detail routes

Use the smallest compatible extension of the existing route:

- `invoice.html?type=po&po=<id>&view=detail` for Purchase Order detail;
- `invoice.html?type=wo&po=<id>&view=detail` for Work Order detail.

This preserves existing draft editor URLs (`type=po&po=<id>`) and current creation URLs (`type=po`), while allowing the dashboard to send issued records to a read-only detail mode. A dedicated backend route is unnecessary because `GET /purchase-orders/:id` already supplies the authority.

## Recommended implementation boundary

Prefer a Web-only package containing:

- `apps/web/dashboard.js` — issued PO/WO links and any narrowly necessary list presentation correction;
- `apps/web/invoice.html` — shared PO/WO detail mode, read-only rendering, supported lifecycle controls, workspace snapshot/async guards, and safe rendering;
- `tests/purchase-order-detail-web.test.js` or the smallest existing Web test location — focused PO/WO detail, routing, exclusion, workspace, and lifecycle coverage.

The implementation report should be a separate documentation artifact. No API, Store, Accounting, Payment, Banking, migration, authentication, or Android file is required.

## Test strategy

Focused tests should cover:

- canonical PO and WO detail links;
- direct deep links and draft-editor compatibility;
- persisted `documentType` labels;
- backend-authoritative item, subtotal, tax, total, currency, dates, and status display;
- invalid Invoice-like identifiers and missing records;
- stale/invalid workspace fail-closed behavior;
- cross-business and cross-team record isolation through existing context;
- delayed PO/WO response after workspace change;
- issue action only for a draft, with duplicate-click and stale-response protection;
- delete action only for a draft;
- no archive/restore/cancel/payment/allocation/settlement controls;
- escaped supplier and item display fields;
- loading, unavailable, malformed, and empty related data states.

Relevant existing regression suites include `tests/api.test.js`, `tests/web-navigation-ownership.test.js`, `tests/web-phase1-routing.test.js`, `tests/action-contract.test.js`, and the Invoice detail Web tests for shared context patterns. The approved elevated execution path is available for localhost-dependent tests; blocked tests must not be counted as passed.

## Blockers and open runtime gates

No backend contract blocker prevents the proposed detail presentation. The following remain separate runtime gates:

- browser deep-link, refresh, back/forward, responsive, keyboard, and accessibility verification;
- PostgreSQL persistence/reload and multi-process concurrency;
- Render deployment and production verification.

The next implementation must stop if it discovers that a requested PO/WO lifecycle action requires a missing backend authority. It must not fill that gap by adding a new backend or accounting behavior inside this Web package.

## Recommended next phase

**Phase 3D.9 — PO/WO Detail and Lifecycle Presentation Implementation**

Implement the shared read-only detail mode and route exposure using the existing contracts, with explicit exclusions for payments, payables, settlement, reconciliation, and unsupported lifecycle actions. Follow with independent acceptance before any commit.
