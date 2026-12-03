-- EAZINVOICE CANDIDATE ONLY. Existing refund/reversal semantics require review
-- before validation; no new product policy is invented here.
DO $$ BEGIN
  IF to_regclass('eazinvoice_payment_reversals') IS NOT NULL THEN
    ALTER TABLE eazinvoice_payment_reversals ADD CONSTRAINT payment_reversal_idempotency_uq UNIQUE(company_id,idempotency_key) NOT VALID;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
