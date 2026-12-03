-- EAZINVOICE CANDIDATE ONLY. Provider authenticity and trusted caller authority
-- remain R4 dependencies.
ALTER TABLE IF EXISTS eazinvoice_payments ADD COLUMN IF NOT EXISTS idempotency_key text;
CREATE UNIQUE INDEX IF NOT EXISTS payments_company_idempotency_uq ON eazinvoice_payments(company_id,idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE OR REPLACE FUNCTION eazinvoice_assert_positive_amount(p_amount numeric) RETURNS void LANGUAGE plpgsql IMMUTABLE AS $$ BEGIN IF p_amount <= 0 THEN RAISE EXCEPTION 'Amount must be positive' USING ERRCODE='22003'; END IF; END; $$;
