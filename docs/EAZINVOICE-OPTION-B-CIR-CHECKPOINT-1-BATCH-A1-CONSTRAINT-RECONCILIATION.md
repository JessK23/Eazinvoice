# Batch A1 Constraint Reconciliation Register

Status: source-review only; candidate remains non-approved and unexecuted.

Authoritative candidates: the eight physical units under `database/design/option-b-corrected-track/implementation/`. The former combined file is retained only as a superseded reference.

## Uniqueness reconciliation

The historical allocation rule in `database/migrations/038_payment_allocations.sql` is `UNIQUE (business_id, idempotency_key)`. The physical Batch A1 replacement candidate now contains five company-scoped replacement targets and a fail-closed catalog guard for the historical allocation constraint. It does not drop the historical constraint and is not executable through the migration runner.

| Rule | Disposition | Candidate evidence |
|---|---|---|
| Invoice number | Replace with company-scoped partial unique index | `group-a1-05...sql`, `a1_invoices_company_number_uq` |
| Purchase-order number | Replace with company-scoped partial unique index | `group-a1-05...sql`, `a1_purchase_orders_company_number_uq` |
| Customer code | Replace with company-scoped partial unique index | `group-a1-05...sql`, `a1_customers_company_code_uq` |
| Vendor code | Replace with company-scoped partial unique index | `group-a1-05...sql`, `a1_vendors_company_code_uq` |
| Payment-allocation idempotency | Replace with company-scoped unique index only after exact historical catalog match | `group-a1-05...sql`, `a1_allocations_company_idempotency_uq` |

Provider-wide identities and other business-scoped financial rules are not blindly replaced; they require separate source and catalog disposition.

Offline totals: 5 replacement candidates implemented; 0 drops authorized; 0 duplicate authoritative definitions; 0 missing dispositions within the eight-resource scope. Live catalog state, historical duplicates, dependent objects and application `ON CONFLICT` compatibility remain unverified.

| Category | Required | Implemented in candidate | Missing/invalid | Evidence |
|---|---:|---:|---:|---|
| Ownership columns | 16 | 16 | 0 | Batch A1 SQL lines 20–35 |
| Canonical company FKs | 6 | 6 | 0 | Batch A1 SQL lines 51–56 |
| Parent-business consistency | 6 | 6 | 0 | Batch A1 SQL lines 51–56 via `(company_id,business_id)` |
| Composite unique targets | 6 | 6 | 0 | Batch A1 SQL lines 44–49 |
| Composite financial FKs | 7 | 7 | 0 | Batch A1 SQL lines 58–64, 66 |
| Company-specific uniqueness | 5 | 5 | 0 | Batch A1 SQL lines 72–76 |
| Immutability function | 1 | 1 | 0 | Batch A1 SQL lines 78–86 |
| Immutability attachments | 8 | 8 | 0 | Batch A1 SQL lines 88–95 |
| Historical audit checks | 8 | 8 | 0 | Batch A1 SQL lines 68–69 and 121–128 |
| Constraint validation | 13 | 13 | 0 | Batch A1 SQL lines 98–110 |
| Final mandatory enforcement | 8 | 8 | 0 | Batch A1 SQL lines 112–119 |

These are candidate SQL objects, not deployed objects. Duplicate/conflicting live constraints, index compatibility, validation order and existing data remain unverified until a separately authorized PostgreSQL catalog review.

The four additional focused tests are in `tests/option-b-gate-2b-a-batch-a1.test.js`: composite relationship presence, eight trigger/enforcement attachments, invalid-structure fixtures, and candidate lockout. They cover the requested negative scenarios structurally, but do not prove live PostgreSQL compilation or catalog state.
