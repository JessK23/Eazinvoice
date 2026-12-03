# Phase 3D.10B — Independent PO/WO Detail and Lifecycle Re-Acceptance

## Baseline

- Branch: `main`
- `HEAD == origin/main == f1603f552d530369994ae2f2cb232d23bcf7a613`
- Staging index: empty.
- No implementation, backend, accounting, database, Android, deployment or Git changes were made during this acceptance.

## Candidate boundary

Implementation candidate:

- `apps/web/dashboard.js`
- `apps/web/invoice.html`
- `tests/po-wo-detail-web.test.js`
- `docs/eazinvoice-remediation-blueprint/167-phase-3d9-po-wo-detail-lifecycle-implementation.md`
- `docs/eazinvoice-remediation-blueprint/169-phase-3d10a-po-wo-email-modal-type-correction.md`

Report 168 remains excluded from the eventual implementation commit. Report 170 is an acceptance artifact and is also excluded.

## Report 168 finding resolution

The original Work Order modal-label defect is closed for valid persisted records. The persisted-type mapper returns:

- `wo` → `Work Order`
- `po` → `Purchase Order`

The detail email modal uses that mapper, not the editor selector. Invalid persisted types prevent the detail email modal from opening. The existing draft-editor selector behavior and `/purchase-orders/:id/email` backend route remain unchanged.

## Remaining acceptance defect

`loadPurchaseOrderDetail()` still computes the fetched type as:

```js
String(documentRecord?.documentType || "po").toLowerCase()
```

Therefore, a malformed or incomplete backend response with no persisted `documentType` can be accepted as a Purchase Order when the URL requests `type=po`. This violates the required fail-closed behavior for missing/unverified document type and could expose document-specific presentation/actions for an unverified record. The email helper itself fails closed, but the detail loader must reject the record before rendering it.

The correction should remove the default-to-PO behavior and require an explicit persisted `po` or `wo` value before rendering or enabling detail actions. No backend or financial changes are required.

## Passed areas

- Valid PO and WO canonical routes and persisted-type mismatch checks are present.
- Valid direct WO and PO email identity mapping is correct at code level and covered by the new mapper regression.
- Detail fields use backend values and escaped text.
- Draft edit/delete, issue, print and email remain the only supported PO/WO actions.
- Payment, settlement, allocation, accounting, ledger, Banking, reconciliation, archive, restore, cancel and void controls remain excluded.
- Workspace scope, generation checks and stale-action guards remain present.
- Existing Invoice detail, payment, allocation, Payment Request, lifecycle and workspace protections remain passing.

## Independent test results

- Focused PO/WO, Invoice, Vendor Bill, Web navigation, routing and action regressions: **47 passed, 0 failed**.
- Full repository suite via the approved elevated localhost execution path: **533 total, 531 passed, 0 failed, 2 skipped**.
- The skipped tests are unrelated live PostgreSQL checks: `PAY-BASE-03 live PostgreSQL concurrency suite` and `postgres document registry persists authoritative metadata`.
- `npm run lint`: passed.
- `npm run build`: passed.
- `git diff --check`: passed.

The full suite result is not treated as sufficient to override the source-level fail-open defect above.

## Open runtime gates

Browser/responsive verification, live PostgreSQL persistence/concurrency, test-role isolation in a live database, and Render deployment remain open. The two PostgreSQL skips do not concern this Web presentation defect.

## Verdict

**CORRECTION REQUIRED**

Do not stage or commit 3D-WEB-02B until missing/invalid persisted `documentType` fails closed in the detail loader and the complete candidate is independently re-accepted again.
