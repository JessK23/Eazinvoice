# EazInvoice Option B CIR Checkpoint 1 — Batch A2 R3.2R Deliverable 3

## Status

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_DELIVERABLE_3_PARTIAL`

This is repository-only, non-executed acceptance preparation. No PostgreSQL connection, SQL execution, migration, historical audit, financial recalculation, role/grant change, service startup or provider call was performed.

## Source-backed responsibility matrix

| Resource | Authority/status | Scope and lineage | Recognition/idempotency | Writer compatibility and blocker |
|---|---|---|---|---|
| `eazinvoice_payment_allocations` | Historical authoritative allocation, migration 038; company-scoped candidate constraints remain pending | Payment→invoice; historical schema is business-scoped in `database/migrations/038_payment_allocations.sql:3-29`; migration 039 adds business composite FKs at `:15-29` | Allocation changes invoice projections in application writer; unique `(business_id,idempotency_key)` at 038:16 | `apps/api/src/postgres-payment-repository.js:69-89` still uses `business_id`; company migration transition required |
| Candidate allocation reversals | Candidate-only, not an authority | `company-financial-mutators-CANDIDATE-NOT-APPROVED.sql:3-8,24-42`; links allocation/payment/invoice by company | Candidate function is intended to reverse allocation and reduce invoice paid amount atomically | Not operational; trusted caller and live constraints are unresolved |
| Customer payment reversals | Historical authority, migration 017; application writer | `database/migrations/017_payment_reversals_refunds_settlement.sql:1-34`; writer `postgres-payment-reversal-repository.js:21-45` | Reversal is independent of refund; idempotency by business/key | Current writer authorizes by business at lines 29-40 and uses business-scoped persistence; company compatibility blocker |
| Vendor payment reversals | Historical authority, migration 017 | `017...sql:36-70` | Separate reversal lineage and idempotency | No complete company-scoped operational writer verified; candidate direction/lineage checks remain pending |
| Customer refunds | Historical authority, migration 017 | `017...sql:72-107`; credit note/payment/customer references | Refund is separate from reversal; writer `postgres-payment-reversal-repository.js:47-67` | Current writer is business-scoped at lines 56-65; company transition blocker |
| Vendor refunds | Historical authority, migration 017 | `017...sql:109-144` | Vendor credit/refund lineage and idempotency | No complete company-scoped operational writer verified |
| Refund reservations | Candidate-only resource | Candidate definitions are referenced by `group-a2-01...sql:10-21` and `group-a2-09r2...sql:7-50` | Reservation must hold funds before completion and be idempotent | Candidate schema/namespace and live writer are not approved |
| Candidate payment reversals | Candidate-only resource | `company-financial-mutators...sql:17-22,72-86` | Company-scoped idempotency and allocation reversal lineage | Not operational; candidate function requires trusted caller |
| Candidate refund events | Candidate-only resource | `company-financial-mutators...sql:9-15,44-70` | Reservation-backed completion and provider identity | Provider namespace approval and live uniqueness remain open |
| Credit notes/vendor credits | Historical authoritative documents, migration 016 | `016_credit_notes_vendor_credits_reversals.sql:1-89` | Independent credit authority; refunds must not duplicate credit recognition | Existing records are business-scoped; company migration and writer compatibility required |

No historical and candidate resource is approved to independently recognize the same event. Historical tables remain the current authority; candidate tables are preparation evidence only.

## FIN-01–FIN-27 preservation

The owner-approved policy is retained unchanged in `docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md:7-37`. The source explicitly says balances are projections, allocations/refunds/reversals are separate records, candidate reservations and live enforcement remain incomplete (`:39-43`). Deliverable 3 therefore does not redesign mutators or silently recalculate history.

## Behavioural fixture

Created `tests/fixtures/option-b-r3-2r-deliverable-3-behavioral.sql`. It is PostgreSQL 17-compatible candidate SQL, bounded by `BEGIN`, local timeouts, and `ROLLBACK`, and targets the intended constrained resources. It does not create tables, roles, constraints, or data in this phase.

It covers positive cases for unallocated and allocated customer payments, vendor payments, customer payment reversals, customer/vendor refunds and reversals, optional payment references, normalized allocation identity, provider identity, and manual refund events. It registers negative cases with expected SQLSTATE and constraint names for direction, contradictory identity, missing companions, cross-company references, nullable allocation identity, provider identity completeness, and duplicate provider identity. Same event IDs in distinct approved namespaces are explicitly distinguished.

The fixture cannot claim actual behavioural acceptance until the candidate resources and constraints compile in a separately authorized disposable PostgreSQL 17 database. Provider namespace approval remains a separate gate.

## R3.4 transferred closure register

The following remain mandatory and unresolved, transferred from R3-B R2 rather than silently corrected here:

1. Stage B mandatory nullability inventory is currently false for every entry.
2. Stage B ordinary versus generated expression enforcement requires integrated closure evidence.
3. Stage D duplicate detection must not pre-filter by expected index name.
4. Stage D expected index ordering needs explicit confirmation.
5. Canonical company and frozen A1 referenced unique targets require closure.
6. Graph validation must compare complete definitions, not only stage IDs.
7. Execution-disabled status must be explicitly enforced.
8. Complete dependency paths and authoritative artifact requirements need closure.
9. PostgreSQL compilation, deparsing and runtime enforcement are live/Phase 2C requirements.

## Remaining Checkpoint 2 blockers

- Historical data ownership and orphan audits have not been run.
- Existing writers use `business_id` in payment/allocation/reversal/refund paths and cannot be treated as company-safe without compatibility work (`postgres-payment-repository.js:23-88`; `postgres-payment-reversal-repository.js:11-65`).
- Candidate mutators require trusted caller authority and are not operational (`company-financial-mutators...sql:1-3,24-27`).
- Provider namespace and duplicate identity contract are not approved.
- Live catalog verification, constraint validation, RLS/FORCE RLS checks, and disposable PostgreSQL behavioural acceptance remain outstanding.

## Offline verification performed

Command:

```powershell
node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-deliverable-3.test.js
```

Expected and recorded assertions: fixture safety/rollback, 14 named negative outcomes plus namespace separation, all FIN-01–FIN-27 policy entries, and frozen-source hash preservation. No database connection is required or opened by this test.

The prior applicable R3-B baseline remains historical evidence only: 285 passed, 0 failed, 0 skipped, 0 todo. It was not relabeled as Deliverable 3 behavioural acceptance.

## Frozen hash inventory

| Artifact | SHA-256 |
|---|---|
| Frozen combined structural source | `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F` |
| Stage B R3-B R2 source | `6D029617166C443EB546AAAF0A5E50FBD0E7297BD4D4159BD571DDDE1B647502` |
| Stage D R3-B R2 source | `FDE64EE05B72A7B46EFEE86C2E1B1307185EC4F0875798DD2B624EA2F3DFE629` |

## Archive contents

The source-review archive includes the report, non-executed behavioural fixture and test, historical migrations and relevant candidate resource definitions, policy, writer evidence, R3-B R2 report, descriptors, validators, and frozen hashes. Credentials, secrets, dumps and customer/KYC records are excluded.

Verified physical properties: `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A2-R3-2R-DELIVERABLE-3-SOURCE-REVIEW.zip`, 119 entries. The final byte size and SHA-256 are reported in the completion response after the archive is closed. The archive is source evidence only and is not acceptance of live SQL.

## Decision

Deliverable 3 is prepared **PARTIAL**. The responsibility matrix and non-executed fixtures are present, but actual financial behaviour, historical compatibility, live catalog state, writer transition, provider namespace approval and transferred R3.4 closure requirements remain blocking. Stage 3 remains NO-GO.
