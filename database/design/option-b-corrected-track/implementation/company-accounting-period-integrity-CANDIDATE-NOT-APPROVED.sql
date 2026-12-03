-- EAZINVOICE CANDIDATE ONLY. Depends on exact period lifecycle and baseline
-- columns; closure authority remains R4.
DO $$ BEGIN
  IF to_regclass('eazinvoice_accounting_periods') IS NOT NULL THEN
    ALTER TABLE eazinvoice_accounting_periods ADD CONSTRAINT accounting_period_company_pair_uq UNIQUE(company_id,id);
    ALTER TABLE eazinvoice_accounting_periods ADD CONSTRAINT accounting_period_dates_ck CHECK(start_date < end_date) NOT VALID;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE OR REPLACE FUNCTION eazinvoice_assert_open_accounting_period(p_status text) RETURNS void LANGUAGE plpgsql IMMUTABLE AS $$ BEGIN IF p_status <> 'open' THEN RAISE EXCEPTION 'Accounting period is closed' USING ERRCODE='42501'; END IF; END; $$;
