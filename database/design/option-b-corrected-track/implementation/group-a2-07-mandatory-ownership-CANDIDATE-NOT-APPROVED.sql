-- CANDIDATE ONLY; mandatory ownership follows population and validation.
ALTER TABLE eazinvoice_vendor_bills ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_credit_notes ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_vendor_credits ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_payment_reversals ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_vendor_payment_reversals ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_customer_refunds ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_vendor_refunds ALTER COLUMN business_id SET NOT NULL;
DO $$ BEGIN
  IF to_regclass('public.eazinvoice_payment_refund_reservations') IS NOT NULL THEN ALTER TABLE eazinvoice_payment_refund_reservations ALTER COLUMN business_id SET NOT NULL; END IF;
  IF to_regclass('public.eazinvoice_candidate_allocation_reversals') IS NOT NULL THEN ALTER TABLE eazinvoice_candidate_allocation_reversals ALTER COLUMN business_id SET NOT NULL; END IF;
  IF to_regclass('public.eazinvoice_candidate_payment_reversals') IS NOT NULL THEN ALTER TABLE eazinvoice_candidate_payment_reversals ALTER COLUMN business_id SET NOT NULL; END IF;
  IF to_regclass('public.eazinvoice_candidate_refund_events') IS NOT NULL THEN ALTER TABLE eazinvoice_candidate_refund_events ALTER COLUMN business_id SET NOT NULL; END IF;
END $$;
ALTER TABLE eazinvoice_vendor_bills ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_credit_notes ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_vendor_credits ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_payment_reversals ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_vendor_payment_reversals ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_customer_refunds ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_vendor_refunds ALTER COLUMN company_id SET NOT NULL;
