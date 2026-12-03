# Phase 3D.10F — Independent PO/WO Final Acceptance

## Baseline

- Branch: `main`
- `HEAD == origin/main == f1603f552d530369994ae2f2cb232d23bcf7a613`
- No staging, commit, push or deployment performed.

## Acceptance result

The cumulative PO/WO candidate was reviewed across detail loading, email, issue, delete, print, draft editing, workspace context and unsupported financial boundaries. The focused and full regressions pass, but the candidate is **not ready to commit**.

## Material finding

The strict helper is used by the detail loader, email modal and delete action. However, the shared `purchaseDocumentActionContext()` guard used by Issue and the `printPurchaseDocumentDetail()` guard validate workspace context and record identity without independently requiring:

```js
persistedPurchaseDocumentType(documentRecord) === requestedPurchaseDocumentType
```

Their current protection depends on the earlier loader having validated the record and on the URL-derived requested type stored in the snapshot. That is weaker than the required action-level invariant: every lifecycle action must fail closed when the persisted type is missing, malformed, wrong-case or mismatched.

## Passed checks

- Focused PO/WO suite: **10 passed, 0 failed**.
- Full regression suite: **535 tests, 533 passed, 0 failed, 2 skipped**.
- Skips remain the live PostgreSQL concurrency and PostgreSQL document-registry persistence checks.
- Strict detail-loader, email-label and delete-action checks pass.
- Workspace/stale-response guards, lifecycle restrictions, Invoice preservation and no-payment/accounting boundaries remain intact.
- Lint, build and `git diff --check`: passed.

## Required correction

Make the shared lifecycle-action guard and print guard reuse the strict persisted-type authority, requiring an exact `po` or `wo` match before Issue or Print can execute. Add behavioral/regression coverage for missing, malformed, wrong-case and mismatched types across Issue, Print, Email and Delete. Do not change backend contracts, accounting, payment, Invoice behavior or supported PO/WO lifecycle semantics.

## Commit status

No implementation files are approved for commit by this acceptance. Reports 167, 169, 171 and 173, the candidate implementation, and unrelated working-tree changes remain uncommitted and preserved.

## Verdict

**CORRECTION REQUIRED**
