# Gate 2B-A Remediation R2.1 — Balance Reconciliation and Financial Mutators

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R2_1_PARTIAL`

## Key finding

Source inspection confirms a hybrid financial model: invoices store `paid_amount` and `balance_amount` (`003_core_business_tables.sql`), payments store `amount`, and allocations are separate rows (`038_payment_allocations.sql`). Refunds and reversals are separate business-scoped records (`017_payment_reversals_refunds_settlement.sql`). The repository does not establish whether stored balances or derived active-allocation sums are authoritative, nor the exact refund/reversal effects. Full R2.1 cannot safely claim completion without owner decisions.

## Implementation

Added `company-payment-allocation-integrity-CANDIDATE-NOT-APPROVED.sql` and updated the isolated descriptor. It adds company ownership to the allocation candidate, indexing, and `eazinvoice_allocate_payment_atomically(...)`, which locks payment and invoice rows, checks company/currency/status/amount/available allocation, enforces idempotency and updates stored invoice balances atomically. It remains inaccessible to untrusted callers pending R4.

Existing R2 candidates were preserved. No competing balance authority or automatic recalculation was introduced.

## Remaining internal gaps

- Refund, reversal, allocation-reversal and balance semantics remain blocked by unresolved owner decisions.
- Complete bill, journal, period, bank and reconciliation mutators are not established by source evidence.
- PostgreSQL concurrency, lock visibility, isolation and failure behavior remain unverified.
- R4 trusted authority, roles, RLS and direct-write restrictions remain required.
- R5 historical ownership, balance reconciliation and constraint validation remain required.

## Tests

R2.1-focused tests cover balance-model reconciliation, atomic allocation structure, invalid amount/currency/balance guards, candidate hashing/discovery exclusion and migration lockout. The full prior suite plus R2.1 tests must pass; no PostgreSQL or financial operation occurred.

## Acceptance matrix summary

Requirements 1–8: **STATIC SOURCE / BLOCKED BY ACCOUNTING SEMANTICS**. Requirements 9–19: **STRUCTURAL CANDIDATE / DEFERRED POSTGRESQL**. Requirements 20–40: **PARTIAL or BLOCKED**, depending on refund, reversal, journal and reconciliation semantics. Requirements 41–50: **STATIC/OFFLINE SAFETY PASS**, with R4/R5/PostgreSQL gates deferred.

## Readiness split

- Authoritative balance reconciliation: **BLOCKED pending owner decisions**.
- Internal financial mutators: **PARTIAL**.
- Accounting SQL: **PARTIAL**.
- Trusted authorization: **BLOCKED pending R4**.
- Historical baseline: **BLOCKED pending R5**.
- PostgreSQL enforcement: **DEFERRED**.
- R3 dependency: may proceed only as a separate offline phase.
- Final migration packaging/application/Stage 3: **BLOCKED / NO-GO**.
