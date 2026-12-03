-- CANDIDATE ONLY; target keys required before composite FKs.
ALTER TABLE eazinvoice_customers ADD CONSTRAINT a1_customers_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_vendors ADD CONSTRAINT a1_vendors_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_invoices ADD CONSTRAINT a1_invoices_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_payments ADD CONSTRAINT a1_payments_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_purchase_orders ADD CONSTRAINT a1_purchase_orders_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocations_company_uq UNIQUE (company_id,id);
