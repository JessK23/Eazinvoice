# Authoritative Financial Balance Reconciliation

Status: `OWNER_POLICY_ADOPTED_CANDIDATE_IMPLEMENTATION_PARTIAL`

The owner-approved financial policy is recorded in `docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md`. The policy resolves the architecture, but does not authorize migrations or make candidate SQL operational.

## Source findings

Baseline migration `003_core_business_tables.sql` stores invoice `total`, `paid_amount` and `balance_amount` as `numeric(14,2)` fields. It stores payment `amount` but no authoritative available/unallocated field. Migration 038 adds allocation rows with `allocated_amount`, `currency`, `status` and a business-scoped idempotency key. Migration 017 adds refunds/reversals, also business-scoped. The repository therefore exposes a hybrid model: stored invoice balances plus derived allocation sums, with no source-established rule for refund/reversal effects on stored balances.

The R2.2 candidate adds a pending-refund reservation ledger and subtracts active reservations from candidate payment availability. This is not a historical correction and does not establish live authority until schema compatibility, trusted caller controls and PostgreSQL acceptance are completed. No automatic recalculation or policy invention was performed.

## Calculation register

| Operation | Source evidence | R2.1 status |
|---|---|---|
| Invoice creation/posting | baseline invoice stored totals/balances | Existing semantics identified; company transition deferred |
| Payment recording | baseline payment amount/status | Available balance formula requires owner confirmation |
| Payment allocation | migration 038 allocation amount/status | Candidate mutator added; refund semantics unresolved |
| Allocation reversal | migration 038 reverse reference | Exact balance effects unresolved |
| Refund/payment reversal | migration 017 | Whether allocated value reopens invoice balance is unresolved |
| Journal posting/reversal | migrations 009/044 | Company scope and authoritative balance relationship require review |
| Bank reconciliation | migration 018/023 | Reconciliation is not assumed to alter payment/invoice balances |

## Required owner decisions

1. Whether `invoice.paid_amount`/`balance_amount` remain authoritative or become maintained projections of active allocations, refunds and reversals.
2. Whether payment availability is `amount - active allocations - applicable reversals/refunds`, and the exact lifecycle statuses included.
3. Whether partial refunds/reversals are supported and how they affect invoice settlement.
4. Currency compatibility and rounding behavior where source evidence is incomplete.

Until these are resolved, the allocation mutator remains a candidate mechanism, not an approved financial authority.
