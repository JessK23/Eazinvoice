# Gate 2B-A Remediation R2 — Accounting Ownership and Financial Integrity

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R2_PARTIAL`

## Implemented candidate units

Added eight non-approved candidate SQL units under `database/design/option-b-corrected-track/implementation/`:

- `company-accounting-ownership-CANDIDATE-NOT-APPROVED.sql`
- `company-financial-constraints-CANDIDATE-NOT-APPROVED.sql`
- `company-financial-idempotency-CANDIDATE-NOT-APPROVED.sql`
- `company-refund-reversal-integrity-CANDIDATE-NOT-APPROVED.sql`
- `company-accounting-period-integrity-CANDIDATE-NOT-APPROVED.sql`
- `company-journal-ledger-integrity-CANDIDATE-NOT-APPROVED.sql`
- `company-bank-reconciliation-integrity-CANDIDATE-NOT-APPROVED.sql`

The isolated dependency descriptor was updated with hashes and dependency gates. Historical migrations, numbered candidates, operational manifests and tracks were not modified.

## Concrete mechanisms

The candidates provide company ownership columns/indexes, ownership immutability trigger support, same-company invoice/customer and payment-allocation composite foreign-key candidates, payment idempotency, period/date and open-period guards, balanced-journal guard, reversal idempotency and bank-account composite uniqueness where the referenced table exists.

## Partial classification rationale

The implementation remains partial because the repository’s baseline table/column compatibility is unresolved, several product domains do not have confirmed authoritative schemas, `NOT VALID` constraints require historical validation, and complete atomic payment allocation, refund/reversal, journal posting, balance reconciliation and bank reconciliation mutators are not established by source evidence. R4 trusted authority and R5 historical transition are also required. No claim of PostgreSQL enforcement is made.

## Tests

R2-focused tests validate candidate presence, company-scoped relationship patterns, idempotency/lifecycle guards, candidate hashes, operational-manifest exclusion and migration lockout. The full prior suite plus R2 tests must pass before this report is accepted. Offline tests do not prove PostgreSQL syntax, concurrency, balances or role enforcement.

## Outstanding blockers

1. Verify exact baseline table definitions and resolve all conditional `IF EXISTS` assumptions.
2. Complete transaction-safe financial mutators without inventing product semantics.
3. Establish authoritative balance, currency, refund and reversal rules from source evidence.
4. Complete R4 role/capability/RLS restrictions and direct-write prevention.
5. Complete R5 historical ownership audit and constraint validation.
6. Perform disposable PostgreSQL 17 enforcement and concurrency acceptance.

Internal R2 implementation: **PARTIAL**. R3 KYC work may proceed only as a separate offline phase; migration packaging, PostgreSQL execution, operational startup and Stage 3 remain blocked/NO-GO.
