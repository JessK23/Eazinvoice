# Phase 3D.10 — Independent PO/WO Detail and Lifecycle Acceptance

## Baseline

- Branch: `main`
- `HEAD == origin/main == f1603f552d530369994ae2f2cb232d23bcf7a613`
- Staging index: empty.

## Candidate boundary reviewed

- `apps/web/dashboard.js`
- `apps/web/invoice.html`
- `tests/po-wo-detail-web.test.js`
- `docs/eazinvoice-remediation-blueprint/167-phase-3d9-po-wo-detail-lifecycle-implementation.md`

The unrelated Android modification and workspace artifacts remain outside this candidate. No implementation, staging, commit, push, deployment, or database changes were made during this acceptance.

## Acceptance findings

### Passed

- The existing `/purchase-orders/:id` authority is reused for detail reads, and backend authorization remains the final access control.
- PO and WO list links use typed detail routes; persisted `documentType` is checked against the requested route before rendering.
- Missing/empty collections and optional values render safe fallbacks; untrusted supplier, item, notes and terms text is escaped.
- Draft edit/delete and issue use the existing authority. Issued documents expose print/email only; no payment, settlement, allocation, accounting, ledger, Banking, archive, restore, cancel or void action was added.
- Workspace query context is propagated to reads and issue requests. Generation and stored-workspace checks prevent stale responses/actions from being applied after context changes.
- Existing Invoice detail behavior and tests remain intact.

### Correction required

The shared `openDocumentEmailModal()` derives the title and fallback document label from `documentTypeLabel()`, which reads `documentTypeSelect.value`. A direct Work Order detail route does not initialize that editor selector before opening the detail email action, so it can display the default Purchase Order label even when the authoritative record is a Work Order. The email endpoint still receives the correct record ID and determines the persisted document type server-side, but the customer-facing Web type presentation is inconsistent.

The correction must make the detail email action use the validated persisted `documentRecord.documentType` (or an equivalent detail context) rather than an uninitialized editor control. It must not change the backend email contract or add financial authority.

## Independent test results

- PO/WO, Invoice detail, Vendor Bill, navigation, routing and Web action regressions: **46 passed, 0 failed**.
- Full repository suite via the approved elevated localhost execution path: **532 total, 530 passed, 0 failed, 2 skipped**.
- The two skips are unrelated live PostgreSQL checks: the PAY-BASE-03 live concurrency suite and the PostgreSQL document-registry persistence test. They do not test this Web package and are not counted as passes.
- `npm run lint`: passed.
- `npm run build`: passed.
- `git diff --check`: passed.

## Open runtime gates

Browser/responsive verification, live PostgreSQL persistence/concurrency, test-role isolation in a live database, and Render deployment remain separate open gates.

## Verdict

**CORRECTION REQUIRED**

Do not stage or commit 3D-WEB-02B until the Work Order email-label/type-context defect is corrected and independently re-accepted. The candidate remains otherwise within the approved Web-only scope.
