-- EAZINVOICE CANDIDATE ONLY. Depends on verified canonical company schema and
-- existing accounting tables. Historical ownership backfill is not included.
ALTER TABLE IF EXISTS eazinvoice_invoices ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE IF EXISTS eazinvoice_payments ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE IF EXISTS eazinvoice_journal_entries ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE IF EXISTS eazinvoice_accounting_periods ADD COLUMN IF NOT EXISTS company_id text;
CREATE INDEX IF NOT EXISTS invoices_company_idx ON eazinvoice_invoices(company_id);
CREATE INDEX IF NOT EXISTS payments_company_idx ON eazinvoice_payments(company_id);
CREATE OR REPLACE FUNCTION eazinvoice_block_financial_ownership_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.company_id IS DISTINCT FROM OLD.company_id OR NEW.business_id IS DISTINCT FROM OLD.business_id) THEN RAISE EXCEPTION 'Financial ownership is immutable' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END; $$;
DO $$ BEGIN
  IF to_regclass('eazinvoice_invoices') IS NOT NULL THEN CREATE TRIGGER invoice_ownership_immutable BEFORE UPDATE ON eazinvoice_invoices FOR EACH ROW EXECUTE FUNCTION eazinvoice_block_financial_ownership_change(); END IF;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
