-- EAZINVOICE CANDIDATE ONLY. Bank/cash applicability and exact baseline columns
-- require schema verification before constraint validation.
DO $$ BEGIN
  IF to_regclass('eazinvoice_bank_accounts') IS NOT NULL THEN
    ALTER TABLE eazinvoice_bank_accounts ADD CONSTRAINT bank_account_company_pair_uq UNIQUE(company_id,id);
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
