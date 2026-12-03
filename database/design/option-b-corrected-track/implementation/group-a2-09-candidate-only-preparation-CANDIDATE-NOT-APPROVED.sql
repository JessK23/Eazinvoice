-- CANDIDATE ONLY; separate preparation gate. No candidate table is created here.
-- The only source-backed candidate definition currently present is the payment
-- refund reservation definition. Other candidate resources fail closed until
-- their authoritative definitions are supplied.
DO $$
DECLARE t text; c text; ty text; pk text;
BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_payment_refund_reservations','eazinvoice_candidate_allocation_reversals','eazinvoice_candidate_payment_reversals','eazinvoice_candidate_refund_events'] LOOP
    IF to_regclass('public.'||t) IS NULL THEN RAISE EXCEPTION 'Candidate-only authoritative definition missing: %',t; END IF;
    FOREACH c IN ARRAY ARRAY['id','company_id','business_id'] LOOP
      SELECT format_type(a.atttypid,a.atttypmod) INTO ty FROM pg_attribute a WHERE a.attrelid=('public.'||t)::regclass AND a.attname=c AND NOT a.attisdropped;
      IF ty IS DISTINCT FROM 'text' THEN RAISE EXCEPTION 'Candidate-only type mismatch %.%: %',t,c,ty; END IF;
    END LOOP;
    SELECT conname INTO pk FROM pg_constraint WHERE conrelid=('public.'||t)::regclass AND contype='p';
    IF pk IS DISTINCT FROM t||'_pkey' THEN RAISE EXCEPTION 'Candidate-only primary-key identity mismatch on %: %',t,pk; END IF;
  END LOOP;
END $$;

ALTER TABLE eazinvoice_payment_refund_reservations ADD CONSTRAINT a2_reservation_company_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_payment_refund_reservations ADD CONSTRAINT a2_reservation_payment_fk FOREIGN KEY(company_id,payment_id) REFERENCES eazinvoice_payments(company_id,id) NOT VALID;
CREATE UNIQUE INDEX a2_reservation_company_id_payment_uq ON eazinvoice_payment_refund_reservations(company_id,id,payment_id);
