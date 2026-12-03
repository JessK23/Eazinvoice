-- CANDIDATE ONLY; historical relationships whose referenced tables/columns exist.
ALTER TABLE eazinvoice_vendor_bills ADD CONSTRAINT a2_vendor_bills_company_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_credit_notes ADD CONSTRAINT a2_credit_notes_company_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_vendor_credits ADD CONSTRAINT a2_vendor_credits_company_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_payment_reversals ADD CONSTRAINT a2_payment_reversals_company_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD CONSTRAINT a2_vendor_payment_reversals_company_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2_customer_refunds_company_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_vendor_refunds ADD CONSTRAINT a2_vendor_refunds_company_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_vendor_bills ADD CONSTRAINT a2_vendor_bills_vendor_fk FOREIGN KEY(company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_credit_notes ADD CONSTRAINT a2_credit_notes_invoice_fk FOREIGN KEY(company_id,source_invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_credit_notes ADD CONSTRAINT a2_credit_notes_customer_fk FOREIGN KEY(company_id,customer_id) REFERENCES eazinvoice_customers(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_vendor_credits ADD CONSTRAINT a2_vendor_credits_bill_fk FOREIGN KEY(company_id,source_vendor_bill_id) REFERENCES eazinvoice_vendor_bills(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_vendor_credits ADD CONSTRAINT a2_vendor_credits_vendor_fk FOREIGN KEY(company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payment_reversals ADD CONSTRAINT a2_payment_reversals_payment_fk FOREIGN KEY(company_id,original_payment_id) REFERENCES eazinvoice_payments(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payment_reversals ADD CONSTRAINT a2_payment_reversals_invoice_fk FOREIGN KEY(company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD CONSTRAINT a2_vendor_payment_reversals_bill_fk FOREIGN KEY(company_id,vendor_bill_id) REFERENCES eazinvoice_vendor_bills(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD CONSTRAINT a2_vendor_payment_reversals_vendor_fk FOREIGN KEY(company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2_customer_refunds_credit_fk FOREIGN KEY(company_id,source_credit_note_id) REFERENCES eazinvoice_credit_notes(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2_customer_refunds_invoice_fk FOREIGN KEY(company_id,source_invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2_customer_refunds_payment_fk FOREIGN KEY(company_id,source_payment_id) REFERENCES eazinvoice_payments(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2_customer_refunds_customer_fk FOREIGN KEY(company_id,customer_id) REFERENCES eazinvoice_customers(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_vendor_refunds ADD CONSTRAINT a2_vendor_refunds_credit_fk FOREIGN KEY(company_id,source_vendor_credit_id) REFERENCES eazinvoice_vendor_credits(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_vendor_refunds ADD CONSTRAINT a2_vendor_refunds_bill_fk FOREIGN KEY(company_id,source_vendor_bill_id) REFERENCES eazinvoice_vendor_bills(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_vendor_refunds ADD CONSTRAINT a2_vendor_refunds_vendor_fk FOREIGN KEY(company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id) NOT VALID;
-- Underlying transaction consistency. Optional child references remain
-- nullable; when supplied, the composite target binds the same transaction.
ALTER TABLE eazinvoice_credit_notes ADD CONSTRAINT a2_credit_notes_invoice_customer_fk FOREIGN KEY(company_id,source_invoice_id,customer_id) REFERENCES eazinvoice_invoices(company_id,id,customer_id) MATCH SIMPLE NOT VALID;
ALTER TABLE eazinvoice_vendor_credits ADD CONSTRAINT a2_vendor_credits_bill_vendor_fk FOREIGN KEY(company_id,source_vendor_bill_id,vendor_id) REFERENCES eazinvoice_vendor_bills(company_id,id,vendor_id) MATCH SIMPLE NOT VALID;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD CONSTRAINT a2_vendor_payment_reversals_bill_vendor_fk FOREIGN KEY(company_id,vendor_bill_id,vendor_id) REFERENCES eazinvoice_vendor_bills(company_id,id,vendor_id) MATCH SIMPLE NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2_customer_refunds_credit_invoice_fk FOREIGN KEY(company_id,source_credit_note_id,source_invoice_id) REFERENCES eazinvoice_credit_notes(company_id,id,source_invoice_id) MATCH SIMPLE NOT VALID;
