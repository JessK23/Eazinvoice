-- CANDIDATE ONLY; amended R3.2R preparation. No candidate resource is created here.
-- Preserves the original Unit09 as evidence; this file is the authoritative
-- replacement candidate for future review, not an executable migration.
DO $$
DECLARE t text; c text; ty text; pk_cols text[]; expected text[];
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'eazinvoice_payment_refund_reservations',
    'eazinvoice_candidate_allocation_reversals',
    'eazinvoice_candidate_payment_reversals',
    'eazinvoice_candidate_refund_events'] LOOP
    IF to_regclass('public.'||t) IS NULL THEN
      RAISE EXCEPTION 'Candidate definition missing: %', t;
    END IF;
    FOREACH c IN ARRAY ARRAY['id','company_id','business_id'] LOOP
      SELECT format_type(a.atttypid,a.atttypmod) INTO ty
      FROM pg_attribute a
      WHERE a.attrelid=('public.'||t)::regclass AND a.attname=c
        AND NOT a.attisdropped;
      IF ty IS DISTINCT FROM 'text' THEN
        RAISE EXCEPTION 'Candidate ownership type mismatch %.%: %', t,c,ty;
      END IF;
    END LOOP;
    SELECT ARRAY(
      SELECT a.attname FROM pg_constraint pc
      JOIN pg_attribute a ON a.attrelid=pc.conrelid AND a.attnum=ANY(pc.conkey)
      WHERE pc.conrelid=('public.'||t)::regclass AND pc.contype='p'
      ORDER BY array_position(pc.conkey,a.attnum)) INTO pk_cols;
    expected := ARRAY['id'];
    IF pk_cols IS DISTINCT FROM expected THEN
      RAISE EXCEPTION 'Candidate primary-key columns mismatch on %: %', t, pk_cols;
    END IF;
  END LOOP;
END $$;

-- The candidate resource definitions must establish these exact targets before
-- any dependent foreign key is considered valid. Existing targets are reused;
-- duplicate differently named targets are rejected by the surrounding gate.
DO $$
BEGIN
  IF to_regclass('public.eazinvoice_payment_refund_reservations') IS NULL THEN
    RAISE EXCEPTION 'Reservation prerequisite missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class i JOIN pg_index x ON x.indexrelid=i.oid
    WHERE i.relname='a2_reservations_company_payment_uq'
      AND x.indrelid='public.eazinvoice_payment_refund_reservations'::regclass
      AND x.indisunique) THEN
    RAISE EXCEPTION 'Authoritative reservation unique target missing';
  END IF;
END $$;

-- Candidate-only structural targets. Nullable allocation_id remains nullable;
-- a later, separately reviewed CHECK must reject one-sided NULL lineage.
ALTER TABLE eazinvoice_payment_refund_reservations
  ADD CONSTRAINT a2r_reservation_company_fk
  FOREIGN KEY(company_id,business_id)
  REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_payment_refund_reservations
  ADD CONSTRAINT a2r_reservation_payment_fk
  FOREIGN KEY(company_id,payment_id)
  REFERENCES eazinvoice_payments(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_candidate_allocation_reversals
  ADD CONSTRAINT a2r_allocation_reversal_company_fk
  FOREIGN KEY(company_id,business_id)
  REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_candidate_payment_reversals
  ADD CONSTRAINT a2r_payment_reversal_company_fk
  FOREIGN KEY(company_id,business_id)
  REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_candidate_refund_events
  ADD CONSTRAINT a2r_refund_event_company_fk
  FOREIGN KEY(company_id,business_id)
  REFERENCES eazinvoice_companies(id,business_id) NOT VALID;

-- Provider namespace is intentionally unresolved until the provider identity
-- contract is approved; company-local provider_event_id is not accepted as a
-- provider-wide identity guarantee.
