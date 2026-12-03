# EazInvoice Option B CIR Checkpoint 1 — Deliverable 3 R2

## Status

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_DELIVERABLE_3_R2_PARTIAL`

This R2 correction is repository-only. No PostgreSQL connection, SQL execution, migration, historical audit, financial recalculation, role/grant change, service startup or provider call occurred.

## Fixture correction

Updated `tests/fixtures/option-b-r3-2r-deliverable-3-behavioral.sql` from comment-only scenarios to actual candidate SQL. It now has:

- `BEGIN`, bounded local lock/statement timeouts, required relation/column preflight, and final `ROLLBACK`.
- Disposable `business_id` `d3-business-a` with two distinct company workspaces: `d3-company-a` and `d3-company-b`.
- Valid parent fixtures for users, businesses, companies, customers, vendors, invoices, vendor bills, credit notes and vendor credits.
- Historical payment, allocation, reversal, refund and vendor resources with explicit `business_id` and `company_id` columns.
- Separate allocated and unallocated refund reservations.
- Candidate allocation reversals, payment reversals and refund events.
- Manual refund without provider identity and provider refunds using the same event ID in distinct namespaces.
- Actual PL/pgSQL negative operations with `RETURNED_SQLSTATE`, `CONSTRAINT_NAME`, exact expected values, explicit `45000` failure on unexpected success, and rethrow of unexpected failures.

The fixture remains a candidate and is not operational migration discovery. It will fail closed if the canonical company or candidate resource schema is absent. Successful insertion in a future disposable run will not by itself prove accounting correctness.

## Negative scenario inventory

| Scenario | Expected SQLSTATE | Expected constraint |
|---|---:|---|
| Missing parent payment direction | 23514 | `a2r_payment_direction_ck` |
| Contradictory customer/vendor payment identity | 23514 | `a2r_payment_direction_identity_ck` |
| Incorrect child payment direction | 23503 | `a2r_customer_reversal_payment_fk` |
| Incorrect customer identity | 23503 | `a2r_customer_reversal_customer_payment_fk` |
| Missing customer companion | 23514 | `a2r_customer_refund_companions_ck` |
| Incorrect vendor bill identity | 23503 | `a2r_vendor_reversal_payment_fk` |
| Incorrect vendor identity | 23503 | `a2r_vendor_refund_payment_fk` |
| Missing vendor companion | 23514 | `a2r_vendor_refund_companions_ck` |
| Cross-company payment | 23503 | `a2r_customer_reversal_payment_fk` |
| Cross-company allocation | 23503 | `a2r_reservation_allocation_payment_fk` |
| Cross-company reservation | 23503 | `a2r_refund_reservation_lineage_fk` |
| Missing child direction | 23514 | `a2r_customer_reversal_direction_ck` |
| Mismatched nullable allocation identity | 23503 | `a2r_refund_exact_reservation_identity_fk` |
| Incomplete provider identity | 23514 | `a2r_refund_provider_identity_pair_ck` |
| Duplicate provider identity in one namespace | 23505 | `a2r_provider_event_namespace_uq` |

The exact source definitions are in `database/design/option-b-corrected-track/implementation/group-a2-r3-2r-stage-e-dependent-financial-constraints-CANDIDATE-NOT-APPROVED.sql:3-25` and the provider index is defined by the Stage C candidate at `group-a2-r3-2r-stage-c-unique-targets-CANDIDATE-NOT-APPROVED.sql:9`.

## Responsibility matrix update

Historical tables remain the financial authority: allocations (`database/migrations/038_payment_allocations.sql:3-16`), reversals/refunds (`database/migrations/017_payment_reversals_refunds_settlement.sql:1-147`), and credit notes/vendor credits (`database/migrations/016_credit_notes_vendor_credits_reversals.sql:1-100`). Candidate reservations and candidate reversal/refund events remain non-authoritative preparation resources (`company-payment-allocation-integrity-CANDIDATE-NOT-APPROVED.sql:7-21`; `company-financial-mutators-CANDIDATE-NOT-APPROVED.sql:3-22`).

| Resource family | Invoice outstanding | Payment availability | Reserved funds | Cash/journal recognition | Lineage/idempotency | Transition blocker |
|---|---|---|---|---|---|---|
| Allocations | Adjusts invoice projection when allocated | Reduces available amount | Consumed by reservation/reversal rules | No independent cash event | `(business/company,idempotency)` | Current writer remains business-scoped (`postgres-payment-repository.js:69-89`) |
| Payment reversals | Restores allocation/invoice projection | Restores eligible payment value | Must respect active reservations | Separate reversal journal | Original payment + idempotency | Current writer uses business authority (`postgres-payment-reversal-repository.js:21-45`) |
| Customer/vendor refunds | Does not replace reversal | Reduces refundable value | Requires reservation where candidate flow applies | Independent refund journal/cash event | Credit/payment lineage + idempotency | Current historical writers are business-scoped (`postgres-payment-reversal-repository.js:47-67`) |
| Credit notes/vendor credits | Creates credit authority | Changes available credit, not payment authority | Not a refund reservation | Separate document/journal lineage | Source invoice/bill + idempotency | Company-scoped writer compatibility unresolved |
| Candidate reservations/events | No direct invoice recognition | Hold or consume future value | Authoritative only for candidate reservation lifecycle | Candidate event must create one journal effect | Exact reservation identity + provider namespace | Provider namespace and trusted mutator authority unapproved |

FIN-01–FIN-27 remain unchanged in `docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md:7-37`. Historical and candidate resources must not independently recognize one financial event; no historical correction or recalculation is introduced.

## Offline regression

New focused command:

```powershell
node --test tests/option-b-gate-2b-a-batch-a2-r3-2r-deliverable-3.test.js
```

The test now checks actual `INSERT INTO` operations, required parent/resource attributes, exception diagnostics, exact constraint names, explicit unexpected-success failure, separate reservation identities, provider namespace separation, rollback boundaries, candidate-only status, and frozen-source preservation.

The prior report recorded 285 passed, but did not preserve its exact executable command or file list. The current reproducible command was:

```powershell
$files=Get-ChildItem tests -File | ? {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*'} | % FullName
node --test $files
```

It selected 40 files and reported **269 passed, 0 failed, 0 skipped, 0 todo**. The focused R2 command reported **3 passed, 0 failed**. The 16-test difference cannot be attributed to a verified removal or rename from current repository evidence: the earlier command/file inventory was not retained. Therefore the prior 285 figure remains historical, unreconciled evidence rather than a silently accepted coverage claim. No test command connects to PostgreSQL.

## Preserved and transferred items

- Frozen combined source remains SHA-256 `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`.
- Batch A1/A2 units, Stage B/D candidates, descriptors, recovered mutator source and FIN-01–FIN-27 were not modified.
- R3.4 transferred catalog/graph/live-verification defects remain mandatory.

## Remaining blockers

Actual PostgreSQL compilation and execution, catalog deparsing, constraint enforcement, historical compatibility, RLS/FORCE RLS, provider namespace approval, and application-writer transition remain unverified. The fixture is not a substitute for disposable PostgreSQL acceptance. Stage 3 remains NO-GO; R3.3 remains HOLD.

## Archive verification

The final source-review archive contains 120 entries. Its closed-file size and SHA-256 are reported in the completion response. It excludes credentials, private keys, dumps, environment secrets and customer/KYC records.
