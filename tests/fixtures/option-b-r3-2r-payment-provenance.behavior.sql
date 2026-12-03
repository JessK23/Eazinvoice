-- NON-EXECUTABLE BEHAVIORAL TEST CANDIDATE.
-- Run only in a separately authorized disposable PostgreSQL database after the
-- candidate structural prerequisites compile. This file is not operational.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '10s';

DO $$ DECLARE n text; BEGIN
  FOREACH n IN ARRAY ARRAY[
    'a2r_payment_direction_ck','a2r_payment_direction_identity_ck',
    'a2r_customer_reversal_payment_fk','a2r_customer_reversal_customer_payment_fk',
    'a2r_customer_refund_payment_fk','a2r_customer_refund_customer_payment_fk',
    'a2r_customer_refund_companions_ck','a2r_vendor_reversal_payment_fk',
    'a2r_vendor_refund_payment_fk'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname=n) THEN
      RAISE EXCEPTION 'Required candidate constraint missing: %', n;
    END IF;
  END LOOP;
END $$;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_payments','eazinvoice_payment_reversals','eazinvoice_customer_refunds','eazinvoice_vendor_payment_reversals','eazinvoice_vendor_refunds'] LOOP
    IF to_regclass('public.'||t) IS NULL THEN RAISE EXCEPTION 'Fixture table missing: %',t; END IF;
  END LOOP;
END $$;

INSERT INTO eazinvoice_payments(id,company_id,payment_direction,customer_id,vendor_bill_id,vendor_id,amount,currency,status)
VALUES ('r3r-customer-payment','r3r-company-a','customer','r3r-customer-a',NULL,NULL,100,'INR','recorded');
INSERT INTO eazinvoice_payments(id,company_id,payment_direction,customer_id,vendor_bill_id,vendor_id,amount,currency,status)
VALUES ('r3r-vendor-payment','r3r-company-a','vendor',NULL,'r3r-bill-a','r3r-vendor-a',100,'INR','recorded');
INSERT INTO eazinvoice_payment_reversals(id,company_id,original_payment_id,payment_direction,customer_id,amount,currency,reversal_date)
VALUES ('r3r-customer-reversal','r3r-company-a','r3r-customer-payment','customer','r3r-customer-a',1,'INR',CURRENT_DATE);
INSERT INTO eazinvoice_customer_refunds(id,company_id,source_credit_note_id,source_payment_id,payment_direction,customer_id,amount,currency,refund_date)
VALUES ('r3r-customer-refund','r3r-company-a','r3r-credit-note','r3r-customer-payment','customer','r3r-customer-a',1,'INR',CURRENT_DATE);

DO $$ DECLARE state text; detail text; BEGIN
  BEGIN INSERT INTO eazinvoice_payments(id,company_id,payment_direction,customer_id,amount,currency,status) VALUES ('r3r-null-direction','r3r-company-a',NULL,'r3r-customer-a',1,'INR','recorded'); RAISE EXCEPTION 'NULL direction unexpectedly succeeded'; EXCEPTION WHEN check_violation THEN GET STACKED DIAGNOSTICS state=RETURNED_SQLSTATE,detail=CONSTRAINT_NAME; IF state<>'23514' OR detail<>'a2r_payment_direction_ck' THEN RAISE; END IF; END;
  BEGIN INSERT INTO eazinvoice_payment_reversals(id,company_id,original_payment_id,payment_direction,customer_id,amount,currency,reversal_date) VALUES ('r3r-wrong-customer','r3r-company-a','r3r-customer-payment','customer','r3r-customer-b',1,'INR',CURRENT_DATE); RAISE EXCEPTION 'Wrong customer unexpectedly succeeded'; EXCEPTION WHEN foreign_key_violation THEN GET STACKED DIAGNOSTICS state=RETURNED_SQLSTATE,detail=CONSTRAINT_NAME; IF state<>'23503' OR detail<>'a2r_customer_reversal_customer_payment_fk' THEN RAISE; END IF; END;
  BEGIN INSERT INTO eazinvoice_customer_refunds(id,company_id,source_credit_note_id,source_payment_id,payment_direction,customer_id,amount,currency,refund_date) VALUES ('r3r-null-customer','r3r-company-a','r3r-credit-note','r3r-customer-payment','customer',NULL,1,'INR',CURRENT_DATE); RAISE EXCEPTION 'NULL refund customer unexpectedly succeeded'; EXCEPTION WHEN check_violation THEN GET STACKED DIAGNOSTICS state=RETURNED_SQLSTATE,detail=CONSTRAINT_NAME; IF state<>'23514' OR detail<>'a2r_customer_refund_companions_ck' THEN RAISE; END IF; END;
END $$;
ROLLBACK;
