# Phase 3D.13 — Vendor Bill Detail and Payable Lifecycle Readiness Audit

## Baseline

- Branch: `main`
- `HEAD == origin/main == 13acdbb3a418f76fb79c6a5ef1bf5b6d06dcb514`
- Read-only audit; no source, staging, commit, push, database or deployment changes.

## Existing backend authority

The repository has sufficient existing authority for a Web-only Vendor Bill detail package:

- `GET /vendor-bills` — workspace-scoped list;
- `GET /vendor-bills/:id` — workspace-scoped detail;
- `POST /vendor-bills` — create through the existing Store/Accounting authority;
- `PATCH /vendor-bills/:id` — update with posted financial-edit restrictions;
- `POST /vendor-bills/:id/payments` — existing Vendor Bill payment authority.

The Web client already exposes `listVendorBills`, `createVendorBill`, `getVendorBill`, `updateVendorBill` and `recordVendorBillPayment` in `apps/api/src/client.js`.

## Authoritative Vendor Bill fields

The existing Store record contains business and workspace lineage, vendor identity, vendor bill and internal numbers, bill/due dates, status, payment status, currency, tax/GST fields, TDS/ITC metadata, expense classification, notes, items and calculated totals. The payment-state refresh derives paid and balance values from effective Vendor Bill payments.

Recognized Vendor Bills invoke the existing accounting/compliance authority. Posted material edits and cancellation/deletion are rejected unless handled by a controlled correction authority. The Web must display these values and states, never recalculate or replace them.

## Current Web exposure

The Purchases-owned `#vendor-bills` surface currently supports:

- Vendor Bill creation;
- draft editing through inline prompts;
- list rendering of status, supplier, dates, currency, total, paid amount, balance and payment status.

It does not currently provide a dedicated deep-linkable detail surface, authoritative loading/error/retry state, complete item/tax/notes presentation, lifecycle action matrix, payment-result refresh, or a clear posted-versus-draft terminal state comparable to the accepted Invoice and PO/WO surfaces.

## Safe implementation boundary

### Recommended package

**3D-WEB-02C — Vendor Bill Detail and Payable Lifecycle Presentation**

Implement a Web-only detail mode using the existing `GET /vendor-bills/:id` authority and workspace context. The first implementation should:

1. Add a stable Vendor Bill detail link/deep link from the Purchases list.
2. Validate the active business/workspace context before the read.
3. Render server-authoritative vendor, dates, status, items, tax, totals, currency, payment status, paid amount and balance.
4. Preserve draft editing through the existing `PATCH` authority.
5. Show only contract-supported actions for draft versus recognized/posted bills.
6. If payment is included in the implementation, call only the existing `POST /vendor-bills/:id/payments` authority and reload the returned/current bill; never create a browser payment or journal authority.
7. Protect all actions with workspace, record-identity, expected-state and stale-response checks.
8. Fail closed for missing, malformed, unauthorized, cross-business or stale records.

## Explicit exclusions

- No new Vendor Bill backend, Store, Accounting, Payment, Allocation, settlement or Banking authority.
- No browser-derived payable balance, tax, TDS, GST or journal calculation.
- No invented archive, restore, cancel, void or reversal lifecycle.
- No source Purchase Order/history link unless an existing authoritative field and route are verified during implementation.
- No PDF or email action unless existing Vendor Bill-specific contracts are verified; the current audit found no corresponding client surface contract.
- No new payment flow; use the existing payment endpoint only if the implementation boundary explicitly includes it.
- No changes to Invoice, PO/WO, authentication, mobile, Eazy, PostgreSQL or Render configuration.
- No visual redesign.

## Acceptance criteria

- deep links load only the selected business/workspace Vendor Bill;
- item, tax, total, payment and balance values come from the backend response;
- drafts, recognized/posted bills and unavailable states expose only supported actions;
- posted financial edits fail through the existing backend rather than being simulated in the browser;
- payment action, if included, is server-authoritative, idempotent according to the existing contract, and reloads authoritative state;
- cross-business/workspace records fail closed;
- delayed responses after workspace or record changes cannot populate the page or execute actions;
- malformed responses do not enable actions;
- no payment, payable or accounting side effect occurs merely from opening the detail page;
- focused Web tests, relevant regressions, lint and build pass.

## Existing evidence

- Vendor Bill/navigation/action-contract readiness tests: **20 passed, 0 failed, 0 skipped**.
- Existing runtime gates remain open: browser/responsive verification, live PostgreSQL persistence/concurrency, test-role isolation and Render deployment.

## Verdict

**READY FOR NARROW IMPLEMENTATION**

Proceed with the Web-only Vendor Bill detail/lifecycle package. Re-run independent acceptance before any commit and keep this readiness report outside the implementation commit unless explicitly approved.
