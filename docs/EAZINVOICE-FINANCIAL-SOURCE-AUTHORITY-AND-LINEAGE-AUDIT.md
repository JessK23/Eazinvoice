# EazInvoice Financial Source Authority and Lineage Audit — R2-C2

Status: PARTIAL; candidate-only, offline review. No SQL or PostgreSQL operation was performed.

## Executive result

The current financial writers emit 19 source labels, but the candidate SQL can safely resolve only eight source tables plus four explicit non-source paths. Three labels are explicitly blocked as unresolved and four require lineage review. The candidate trigger therefore fails closed rather than accepting unsupported or cross-company sources. It is not approved for deployment.

## Source-label reconciliation

| Label | Application evidence | Candidate disposition |
|---|---|---|
| invoice | `apps/api/src/accounting-service.js:330,356` | supported; resolves `eazinvoice_invoices` |
| payment | `.../accounting-service.js:377,395,422,443` | supported; resolves `eazinvoice_payments` |
| payment_allocation | `.../accounting-service.js:476,494` | supported; resolves allocations |
| payment_allocation_reversal | `.../accounting-service.js:530,544` | blocked pending lineage review |
| vendor_bill | `.../accounting-service.js:615` | supported; resolves vendor bills |
| vendor_payment | `.../accounting-service.js:664` | blocked pending lineage review |
| customer_payment_reversal | `.../accounting-service.js:706` | blocked pending lineage review |
| vendor_payment_reversal | `.../accounting-service.js:759` | blocked pending lineage review |
| expense | `.../accounting-service.js:807` | blocked unresolved |
| expense_reversal | `.../accounting-service.js:841` | blocked unresolved |
| customer_refund | `.../accounting-service.js:881` | supported; resolves refunds |
| vendor_refund | `.../accounting-service.js:931` | supported; resolves refunds |
| sales_credit_note | `.../accounting-service.js:980` | supported; resolves credit notes |
| vendor_credit | `.../accounting-service.js:1037` | supported; resolves vendor credits |
| provider_settlement | `.../accounting-service.js:175` | blocked unresolved |
| manual/opening/closing/corrective | explicit accounting paths | permitted without external source lookup |

The contract is recorded in `database/design/option-b-corrected-track/batch-a3-r2c2-source-authority.json` (19 labels, `unknownSourcePolicy: reject`).

## Candidate enforcement

`database/design/option-b-corrected-track/implementation/group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql:71-94` uses fixed SQL branches only; it rejects unknown labels, missing/unowned sources, and mismatched `business_id` or `company_id`. The deferred constraint trigger `a3_financial_source_authority_ct` runs on insert and relevant updates. No dynamic SQL or caller-supplied relation name is used.

The same Unit03 file contains the posted-event downgrade guard at lines 31-35. It locks the linked journal and rejects downgrading a posted event while its automatic journal remains posted.

`.../group-a3-04-historical-financial-integrity-audit-CANDIDATE-NOT-APPROVED.sql:22-28` uses the same closed source allowlist for historical auditing and reports unsupported or unresolved source types.

## Boundary findings

Manual, opening, closing and corrective entries are not external-source events and remain explicit paths. Ordinary payment allocations remain same-company source mappings. Inter-company payment workflows are not authorized by this candidate mapping and require a separate reviewed source/settlement contract; parent-business equality alone is insufficient.

The application currently emits unresolved labels, so enabling this candidate before mapping those writers would cause intentional fail-closed write failures. This is a compatibility blocker, not a reason to broaden the allowlist.

## R2-C1 residuals

RES-01 through RES-05 remain retained as residual obligations: live catalog verification, historical data audit, complete writer lineage for blocked labels, concurrency execution against PostgreSQL 17, and operational integration review. Offline fixtures are preparation only.

## Evidence

Focused command:

```text
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js tests/a3-r2c1-r2-architecture.test.js tests/a3-r2c2-source-authority.test.js
```

Result: 28 passed, 0 failed, 0 skipped, 0 todo. Applicable suite result before this focused addition: 313 passed, 0 failed. The full applicable suite must be rerun after packaging.

No database connection, migration, SQL execution, role/grant change, service startup or application write occurred.

## Recommendation

Keep status PARTIAL. Resolve and review the four lineage-review labels and three blocked labels, then perform separately authorized disposable PostgreSQL 17 tests for source resolution, posted-event concurrency, role enforcement and pool cleanup. Do not approve the candidate SQL or advance to Batch A4.
