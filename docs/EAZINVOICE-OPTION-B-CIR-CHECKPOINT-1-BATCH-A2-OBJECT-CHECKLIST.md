# Batch A2 Source-Backed Object Checklist

| Resource | Classification | Source | Ownership | Relationship coverage | Status |
|---|---|---|---|---|---|
| vendor_bills | historical | migrations/015 | business_id; company candidate | vendor | candidate prepared |
| credit_notes | historical | migrations/016 | business_id; company candidate | invoice, customer | candidate prepared |
| vendor_credits | historical | migrations/016 | business_id; company candidate | vendor bill, vendor | candidate prepared |
| payment_reversals | historical | migrations/017 | business_id; company candidate | original payment, optional invoice | candidate prepared |
| vendor_payment_reversals | historical | migrations/017 | business_id; company candidate | optional bill, vendor, original payment | candidate prepared; vendor-payment target unresolved |
| customer_refunds | historical | migrations/017 | business_id; company candidate | credit note, optional invoice/payment/customer | candidate prepared |
| vendor_refunds | historical | migrations/017 | business_id; company candidate | vendor credit, optional bill/payment, vendor | candidate prepared |
| payment_refund_reservations | candidate-only | `company-payment-allocation-integrity` | company_id | payment, optional allocation | deferred candidate dependency |
| candidate_allocation_reversals | candidate-only | `company-financial-mutators` | company_id | allocation, payment, invoice | deferred candidate dependency |
| candidate_payment_reversals | candidate-only | `company-financial-mutators` | company_id | original payment | deferred candidate dependency |
| candidate_refund_events | candidate-only | `company-financial-mutators` | company_id | payment, optional allocation/reservation | deferred candidate dependency |

Batch A3 ledger/journal/financial-event relationships are explicitly deferred and are not implemented by A2.
