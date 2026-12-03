ALTER TABLE eazinvoice_invoices ADD CONSTRAINT a1_invoice_customer_company_fk FOREIGN KEY (company_id,customer_id) REFERENCES eazinvoice_customers(company_id,id);
ALTER TABLE eazinvoice_invoice_items ADD CONSTRAINT a1_invoice_item_invoice_company_fk FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id);
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocation_payment_company_fk FOREIGN KEY (company_id,payment_id) REFERENCES eazinvoice_payments(company_id,id);
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocation_invoice_company_fk FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id);
ALTER TABLE eazinvoice_purchase_orders ADD CONSTRAINT a1_purchase_order_vendor_company_fk FOREIGN KEY (company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id);
ALTER TABLE eazinvoice_purchase_order_items ADD CONSTRAINT a1_purchase_item_order_company_fk FOREIGN KEY (company_id,purchase_order_id) REFERENCES eazinvoice_purchase_orders(company_id,id);
