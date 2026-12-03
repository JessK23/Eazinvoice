-- CANDIDATE ONLY; company and financial relationships; NOT VALID defers historical validation.
ALTER TABLE eazinvoice_customers ADD CONSTRAINT a1_customers_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_vendors ADD CONSTRAINT a1_vendors_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_invoices ADD CONSTRAINT a1_invoices_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_invoice_items ADD CONSTRAINT a1_invoice_items_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_payments ADD CONSTRAINT a1_payments_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocations_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_purchase_orders ADD CONSTRAINT a1_purchase_orders_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_purchase_order_items ADD CONSTRAINT a1_purchase_order_items_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_invoices ADD CONSTRAINT a1_invoice_customer_company_fk FOREIGN KEY (company_id,customer_id) REFERENCES eazinvoice_customers(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_invoice_items ADD CONSTRAINT a1_invoice_item_invoice_company_fk FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payments ADD CONSTRAINT a1_payment_invoice_company_fk FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocation_payment_company_fk FOREIGN KEY (company_id,payment_id) REFERENCES eazinvoice_payments(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocation_invoice_company_fk FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocation_reversal_company_fk FOREIGN KEY (company_id,reversed_by_allocation_id) REFERENCES eazinvoice_payment_allocations(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_purchase_order_items ADD CONSTRAINT a1_purchase_item_order_company_fk FOREIGN KEY (company_id,purchase_order_id) REFERENCES eazinvoice_purchase_orders(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_purchase_orders ADD CONSTRAINT a1_purchase_order_vendor_company_fk FOREIGN KEY (company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id) NOT VALID;
