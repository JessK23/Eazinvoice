# EazInvoice Option B CIR Checkpoint 1 — Batch A2 R3.3

## Status

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_3_PARTIAL`

Repository-only candidate preparation is complete. No PostgreSQL connection, SQL execution, historical audit, mapping, backfill, recalculation, migration, role/grant/RLS change, service startup, provider call or production change occurred.

## Candidate artifacts

1. `database/design/option-b-corrected-track/implementation/group-a2-r3-3-historical-integrity-audit-CANDIDATE-NOT-APPROVED.sql`
   - Read-only transaction and bounded timeout.
   - LEFT JOIN orphan and cross-company checks for ownership, vendor bills, credits, reversals, refunds, allocations, reservations and candidate refund lineage.
   - Historical payment classification for unallocated customer, allocated customer, vendor, ambiguous direction/identity and empty-string/null cases.
2. `database/design/option-b-corrected-track/implementation/group-a2-r3-3-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql`
   - Nine exact source-backed uniqueness definitions.
   - Duplicate checks preserve company scope, empty-string predicates, nullable semantics, provider namespace and ordered keys.
   - Catalog evidence reports existing equivalent/incompatible indexes without creating any object.
3. `database/design/option-b-corrected-track/implementation/group-a2-r3-3-restrictive-reconciliation-CANDIDATE-NOT-APPROVED.sql`
   - Exact legacy relation/object/replacement inventory for nine objects.
   - Reports OIDs, ordered identity metadata, predicates and all dependency tuples.
   - Explicitly excludes primary keys and performs no DROP, CASCADE or rename.

## Source basis

- Historical payment/reversal/refund definitions: `database/migrations/017_payment_reversals_refunds_settlement.sql:1-147`.
- Historical credit/vendor-credit definitions: `database/migrations/016_credit_notes_vendor_credits_reversals.sql:1-100`.
- Historical allocations and business-scoped uniqueness: `database/migrations/038_payment_allocations.sql:3-38`.
- Existing company integrity: `database/migrations/039_payment_allocation_company_integrity.sql:10-29`.
- A1 restrictive replacement pattern: `database/design/option-b-corrected-track/implementation/group-a1-05-uniqueness-reconciliation-CANDIDATE-NOT-APPROVED.sql:1-93`.
- A2 historical audit baseline: `group-a2-04-historical-audits-CANDIDATE-NOT-APPROVED.sql`.
- A2 dependency baseline: `group-a2-05-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql`.

No equality between `business_id` and `company_id` is assumed.

## R3.4 consolidated closure register

The following remain mandatory and unsatisfied: Stage B nullability coverage; Stage D duplicate detection and ordering confirmation; canonical company/A1 referenced targets; complete graph-definition and execution-disabled validation; all Deliverable 3 fixture ownership/constraint-preflight defects; exact positive outcome assertions; optional absent-reference cases; and reconciliation of the historical 285-test report against the reproducible 269-test selection. Live PostgreSQL compilation, catalog deparsing, historical data results, RLS/FORCE RLS and constraint validation remain deferred.

## Dependency and activation gates

Historical audit must pass before Unit02 and Stage C. Exact replacement identity, uniqueness, predicates and dependencies must be verified before any future removal is considered. Replacement-before-removal is preserved. No external prerequisite is marked satisfied, and no descriptor or operational manifest is changed.

## Offline verification

Focused command:

```powershell
node --test tests/option-b-gate-2b-a-batch-a2-r3-3.test.js
```

Result: **5 passed, 0 failed, 0 skipped, 0 todo**.

Applicable selection:

```powershell
$files=Get-ChildItem tests -File | ? {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*'} | % FullName
node --test $files
```

Result: **274 discovered/executed, 274 passed, 0 failed, 0 skipped, 0 todo**. This includes the current 269-test baseline plus five R3.3 tests. `node --check` passed and `git diff --check` passed with only pre-existing line-ending warnings. The historical 285 result remains unreconciled because its exact command/file inventory was not retained.

## Frozen integrity

Frozen combined source remains SHA-256 `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`. Batch A1/A2 accepted units, R2 fixture, FIN-01–FIN-27, descriptors and operational migration files remain outside this change.

## Decision

R3.3 is **PARTIAL**: candidate audits and restrictive catalog evidence are prepared and offline-tested, but no historical or PostgreSQL acceptance has occurred. R3.4 remains required; Batch A3 and Stage 3 remain blocked.
