# Phase 3D.10D — Independent PO/WO Final Re-Acceptance

## Baseline

- Branch: `main`
- `HEAD == origin/main == f1603f552d530369994ae2f2cb232d23bcf7a613`
- No staging, commit, push or deployment performed.

## Acceptance result

The complete candidate was reviewed against Reports 167, 169 and 171. The strict loader validation is present and the focused/full regressions are green, but the candidate is **not ready to commit**.

## Material finding

`deletePurchaseDocumentDetail()` still validates the record with:

```js
String(documentRecord.documentType || "po").toLowerCase()
```

This is a remaining fail-open lifecycle-action path. A malformed or missing persisted `documentType` could be interpreted as `po` and pass the delete guard if the function is reached with that record. The detail loader correctly rejects the same malformed response, but the action authority must independently require the exact persisted `po` or `wo` value; it must not supply a default or normalize casing.

## Passed checks

- Focused PO/WO suite: **48 passed, 0 failed**.
- Full suite: **534 tests, 532 passed, 0 failed, 2 skipped**.
- Skipped tests are the existing live PostgreSQL concurrency and PostgreSQL document-registry persistence tests.
- Lint, build and `git diff --check`: passed.
- Valid persisted `po` and `wo` detail routes, email labels, workspace guards, lifecycle restrictions, Invoice preservation and unsupported payment/accounting boundaries remain structurally intact.

## Required correction

Change the delete-action guard to use the shared strict persisted-type authority and require an exact match. Add a regression proving missing, malformed, wrong-case and mismatched types cannot enable or execute deletion. Do not alter the backend, lifecycle contract, accounting, payment, Invoice behavior or unrelated dashboard/editor fallbacks.

## Commit status

No files are approved for commit by this acceptance. Reports 167, 169 and 171, the implementation candidate, Report 170, and unrelated working-tree changes remain uncommitted and preserved.

## Verdict

**CORRECTION REQUIRED**
