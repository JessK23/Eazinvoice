# EazInvoice WP01-R1 — Authoritative Architecture Recovery and Closure Validator Integrity

## Decision

`EAZINVOICE_BATCH_A3_CONTROLLED_CLOSURE_WP01_R1_PARTIAL`

The bounded validator correction and architecture-source inventory are complete offline. Full architecture alignment remains blocked because separate FIN-01..FIN-32 source documents and an independent approval record were not found.

## Architecture recovery

Recovered and hashed authoritative-source candidates:

- `docs/architecture.md`
- `docs/technical-architecture.md`
- `docs/EAZINVOICE-END-TO-END-PROCESS-AUDIT-AND-MASTER-ARCHITECTURE-ALIGNMENT-PROTOCOL-V1.0.md`
- `docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md`
- `docs/EAZINVOICE-FINANCIAL-POSTING-AUTHORITY-AND-RECOGNITION-ADDENDUM-V1.0.md`
- `docs/EAZINVOICE-FINANCIAL-POSTING-END-TO-END-ARCHITECTURE-AUDIT.md`
- `docs/STAGE-1C-ACCOUNTING-INTEGRITY.md`
- `docs/STAGE-1D-FINANCIAL-INTEGRITY.md`

The complete inventory and hashes are in `docs/EAZINVOICE-AUTHORITATIVE-ARCHITECTURE-SOURCE-INVENTORY.json` and its Markdown companion. Separate FIN policy files and independent approval evidence remain missing; no substitute report is treated as approval.

## Validator correction

`scripts/a3-closure-register-validator.mjs` now maintains an independent 38-ID inventory, rejects grouped/unknown/duplicate/missing IDs, requires structured evidence for completion claims, validates evidence type, absolute path, requirement ID, SHA-256, method and result, and verifies artifact existence and hash. It rejects fabricated independent-acceptance text and invalid live completion claims.

The prior C1-R05 `complete-offline` claim was reclassified to `partial` because it lacked structured artifact evidence.

## Tests

Focused command:

```text
node --test tests/a3-r2c3-catalog-closure.test.js
```

Result: **5 passed, 0 failed, 0 skipped, 0 todo**.

The tests cover fabricated completion, verified structured evidence, incorrect evidence identity, unsupported completion evidence and hash mismatch.

## Preserved defects

Unit05 exact `conindid`, operator-class, collation, ordering-option and full dependency allowlist behavior remain candidate/live verification requirements. Unit06 validation statements remain candidate-only. R2-C1 concurrency, R2-C2 exception/lineage/lifecycle controls, unresolved source labels, historical data checks, Batch A2 closure and migration safety remain unresolved.

## Status matrix

| Area | Status |
|---|---|
| Architecture source recovery | Partial — core documents recovered; FIN-01..FIN-32 separate source set absent |
| Closure validator integrity | Completed offline for structured evidence contract |
| Unit05 exact catalog enforcement | Partial |
| Unit06 validation assertions | Partial |
| Complete FP-01..FP-20 architecture audit | Blocked by missing authoritative approval/source records |
| Live PostgreSQL and operational acceptance | Blocked |

No PostgreSQL connection, SQL execution, migration, role/grant change, service startup or operational activation occurred. WP02 and R2-C5 remain unauthorized.
