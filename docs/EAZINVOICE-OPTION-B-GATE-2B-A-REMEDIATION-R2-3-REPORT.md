# Gate 2B-A Remediation R2.3 — Targeted Financial Mutators

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R2_3_PARTIAL`

## Implemented candidate mechanisms

`company-financial-mutators-CANDIDATE-NOT-APPROVED.sql` adds candidate-only, company-bound internal mutators:

| Operation | Signature | Mechanism |
|---|---|---|
| Allocation reversal | `eazinvoice_reverse_allocation_atomically(text,text,text,numeric,text,text)` | Locks allocation/payment, bounds cumulative reversal and reservation conflicts, records immutable reversal, restores invoice projection. |
| Refund completion | `eazinvoice_complete_refund_atomically(text,text,text,text,numeric,text,text,text,text)` | Locks reservation/payment, validates lifecycle and currency, optionally reverses the named allocation, records provider-event/idempotency identity, consumes reservation. |
| Payment reversal | `eazinvoice_reverse_payment_atomically(text,text,text,numeric,text,text,text)` | Locks payment, bounds effective reversal against completed refunds/reversals, records reversal and reverses active allocations. |

All three are `SECURITY INVOKER`, use a restricted search path, revoke `PUBLIC EXECUTE`, and remain candidate-only. Trusted capability/caller enforcement is intentionally deferred to R4.

## Boundaries and limitations

These functions preserve original rows and do not initiate cash movement or provider calls. Credit-note/debit-adjustment source support is insufficient for a safe new mutator, so that portion remains a future functional dependency. PostgreSQL concurrency, exact baseline compatibility, historical reconciliation and trusted authority remain unverified.

The candidate SQL assumes the R2.2 reservation table and the baseline payment/allocation/invoice columns documented in migrations 003, 017 and 038. It must not be promoted without disposable PostgreSQL compilation and behavioral testing.

## Test discovery reconciliation

The prior 73-test command explicitly listed the R2.1 and earlier files but did not include the newly added R2.2 test. R2.2 therefore did not add to the reported count. The R2.3 test is now a separate focused file and must be included in the next explicit combined command; no test count is claimed here beyond the focused result.

## Remaining blockers

- Candidate SQL has not been executed or compiled against PostgreSQL.
- R4 trusted authorization, ownership, capability and direct-write restrictions remain outstanding.
- Credit adjustments, journal/period mutators and reconciliation reversal require source-supported implementation or explicit future scope.
- Phase 2C concurrency and R5 historical reconciliation remain deferred.
- Statutory accounting validation remains external.

R3 may proceed only if it does not require these mutators' live trust-boundary or schema verification; R2.3 itself is not operational completion.
