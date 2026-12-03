-- EAZINVOICE CANDIDATE ONLY. NOT APPROVED OR EXECUTABLE.
-- Explicitly prepares only source-confirmed relationships; all other tables
-- remain activation-locked until their exact columns are reconciled.
DO $$
BEGIN
  IF to_regclass('public.eazinvoice_customers') IS NULL OR to_regclass('public.eazinvoice_invoices') IS NULL THEN
    RAISE EXCEPTION 'Invoice/customer tables are required before composite constraints' USING ERRCODE='42P01';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid='public.eazinvoice_customers'::regclass AND attname='company_id' AND NOT attisdropped) OR NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid='public.eazinvoice_invoices'::regclass AND attname='company_id' AND NOT attisdropped) THEN
    RAISE EXCEPTION 'Invoice/customer company ownership columns are required' USING ERRCODE='42703';
  END IF;
END $$;

-- The following definitions are intentionally guarded by exact prerequisite
-- checks. An incompatible existing constraint must fail, never be swallowed.
ALTER TABLE eazinvoice_customers
  ADD CONSTRAINT candidate_customers_company_id_id_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_invoices
  ADD CONSTRAINT candidate_invoices_company_id_id_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_invoices
  ADD CONSTRAINT candidate_invoices_customer_company_fk
  FOREIGN KEY (company_id,customer_id)
  REFERENCES eazinvoice_customers(company_id,id) NOT VALID;

-- Ownership is immutable after controlled population. No backfill is included.
CREATE OR REPLACE FUNCTION eazinvoice_candidate_block_financial_ownership_change()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.company_id IS DISTINCT FROM OLD.company_id OR NEW.business_id IS DISTINCT FROM OLD.business_id) THEN
    RAISE EXCEPTION 'Company and parent ownership are immutable' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END $$;
