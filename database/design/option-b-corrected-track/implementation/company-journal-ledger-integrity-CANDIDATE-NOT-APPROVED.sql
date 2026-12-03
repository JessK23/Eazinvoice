-- EAZINVOICE CANDIDATE ONLY. Applicable only where the existing product's
-- journal model supplies the referenced columns; no new ledger subsystem.
CREATE OR REPLACE FUNCTION eazinvoice_assert_balanced_journal(p_debits numeric, p_credits numeric) RETURNS void LANGUAGE plpgsql IMMUTABLE AS $$ BEGIN IF p_debits IS DISTINCT FROM p_credits THEN RAISE EXCEPTION 'Journal is not balanced' USING ERRCODE='23514'; END IF; END; $$;
ALTER TABLE IF EXISTS eazinvoice_journal_entries ADD CONSTRAINT journal_company_id_not_empty_ck CHECK(company_id IS NOT NULL) NOT VALID;
