# Batch A1 Object-Level Checklist

| Resource | Ownership columns | Primary key | Canonical FK | Financial FK | Duplicate/unique audit | Validation | Immutability |
|---|---|---|---|---|---|---|---|
| customers | company_id, business_id | id text | company/business | — | customer_code | required | trigger 1 |
| vendors | company_id, business_id | id text | company/business | — | vendor_code | required | trigger 2 |
| invoices | company_id, business_id | id text | company/business | customer, payment | invoice_number | required | trigger 3 |
| invoice_items | company_id, business_id | line_id text | company/business | invoice | — | required | trigger 4 |
| payments | company_id, business_id | id text | company/business | invoice | — | required | trigger 5 |
| payment_allocations | company_id, business_id | id text | company/business | payment, invoice, reversal | idempotency_key | required | trigger 6 |
| purchase_orders | company_id, business_id | id text | company/business | vendor | po_number | required | trigger 7 |
| purchase_order_items | company_id, business_id | line_id text | company/business | purchase order | — | required | trigger 8 |

Source definitions: `database/migrations/003_core_business_tables.sql`, `database/migrations/012_canonical_business_identity.sql`, `database/migrations/038_payment_allocations.sql`, and candidate Units 01–08. Live catalog confirmation remains required.
