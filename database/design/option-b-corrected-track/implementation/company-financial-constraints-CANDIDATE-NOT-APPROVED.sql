-- EAZINVOICE CANDIDATE ONLY. Composite constraints require exact baseline
-- columns and unique target keys; unresolved tables remain explicit blockers.
DO $$ BEGIN
  IF to_regclass('eazinvoice_invoices') IS NOT NULL AND to_regclass('eazinvoice_customers') IS NOT NULL THEN
    ALTER TABLE eazinvoice_customers ADD CONSTRAINT customers_company_id_id_uq UNIQUE(company_id,id);
    ALTER TABLE eazinvoice_invoices ADD CONSTRAINT invoices_company_id_id_uq UNIQUE(company_id,id);
    ALTER TABLE eazinvoice_invoices ADD CONSTRAINT invoices_customer_company_fk FOREIGN KEY(company_id,customer_id) REFERENCES eazinvoice_customers(company_id,id) NOT VALID;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  IF to_regclass('eazinvoice_payment_allocations') IS NOT NULL AND to_regclass('eazinvoice_payments') IS NOT NULL AND to_regclass('eazinvoice_invoices') IS NOT NULL THEN
    ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT allocation_payment_company_fk FOREIGN KEY(company_id,payment_id) REFERENCES eazinvoice_payments(company_id,id) NOT VALID;
    ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT allocation_invoice_company_fk FOREIGN KEY(company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
