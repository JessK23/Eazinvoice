# EazInvoice Accounting and Financial Integrity Policy — Version 1.0

**Approval status: OWNER APPROVED**

This document records the approved financial architecture. It is a policy baseline, not migration or production authorization. Statutory accounting, GST and applicable reporting requirements require independent professional validation.

## Policy register

| ID | Policy |
|---|---|
| FIN-01 | Hybrid financial balance architecture with safeguards. |
| FIN-02 | Authoritative financial transaction records. |
| FIN-03 | Stored balances are calculated projections. |
| FIN-04 | Advance and unallocated customer payments. |
| FIN-05 | Single payment allocation across multiple invoices. |
| FIN-06 | Full and partial allocation reversals. |
| FIN-07 | Full and partial payment refunds with safeguards. |
| FIN-08 | Pending refund reservations. |
| FIN-09 | Payment reversal independent of refund. |
| FIN-10 | Credit notes independent of refunds. |
| FIN-11 | Posted financial record immutability. |
| FIN-12 | Atomic internal financial transactions. |
| FIN-13 | Financial operation idempotency. |
| FIN-14 | Double-entry accounting integrity where applicable. |
| FIN-15 | Accounting period locking. |
| FIN-16 | Exact monetary precision. |
| FIN-17 | Independent company accounting and ledgers. |
| FIN-18 | Controlled inter-company transactions with safeguards. |
| FIN-19 | Auditable financial reconciliation. |
| FIN-20 | No automatic historical balance correction. |
| FIN-21 | Financial audit trail and transaction traceability. |
| FIN-22 | Customer and vendor subledger integrity. |
| FIN-23 | Company-specific financial document numbering with statutory safeguards. |
| FIN-24 | Controlled and auditable opening balances. |
| FIN-25 | Maker-checker financial approval controls. |
| FIN-26 | Multi-currency accounting architecture with safeguards. |
| FIN-27 | Consolidated financial reporting architecture for future implementation. |

## Implementation status

The current repository has a hybrid baseline: invoice `paid_amount` and `balance_amount` are stored projections, while allocations, refunds and reversals are separate records. The candidate track now documents company-scoped allocation locking and availability checks, but refund reservations, allocation reversals, trusted caller authority and live PostgreSQL enforcement remain incomplete. No historical balance is recalculated or silently corrected.

The policies requiring future work are deliberately retained as requirements rather than represented as completed implementation. Candidate SQL remains outside executable migration discovery and the migration safety lockout remains active.
