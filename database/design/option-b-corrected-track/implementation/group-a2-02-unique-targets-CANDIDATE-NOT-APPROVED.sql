-- CANDIDATE ONLY; unique targets mirror historical predicates and remain inactive.
CREATE UNIQUE INDEX a2_vendor_bills_company_vendor_number_uq ON eazinvoice_vendor_bills(company_id,vendor_id,vendor_bill_number) WHERE vendor_bill_number IS NOT NULL AND vendor_bill_number <> '';
CREATE UNIQUE INDEX a2_payment_reversals_company_idempotency_uq ON eazinvoice_payment_reversals(company_id,idempotency_key) WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
CREATE UNIQUE INDEX a2_vendor_payment_reversals_company_idempotency_uq ON eazinvoice_vendor_payment_reversals(company_id,idempotency_key) WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
CREATE UNIQUE INDEX a2_customer_refunds_company_idempotency_uq ON eazinvoice_customer_refunds(company_id,idempotency_key) WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
CREATE UNIQUE INDEX a2_vendor_refunds_company_idempotency_uq ON eazinvoice_vendor_refunds(company_id,idempotency_key) WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
-- Composite targets required by the A2 foreign keys; no partial predicates.
CREATE UNIQUE INDEX a2_vendor_bills_company_id_uq ON eazinvoice_vendor_bills(company_id,id);
CREATE UNIQUE INDEX a2_credit_notes_company_id_uq ON eazinvoice_credit_notes(company_id,id);
CREATE UNIQUE INDEX a2_vendor_credits_company_id_uq ON eazinvoice_vendor_credits(company_id,id);
CREATE UNIQUE INDEX a2_payment_reversals_company_id_uq ON eazinvoice_payment_reversals(company_id,id);
CREATE UNIQUE INDEX a2_vendor_payment_reversals_company_id_uq ON eazinvoice_vendor_payment_reversals(company_id,id);
CREATE UNIQUE INDEX a2_customer_refunds_company_id_uq ON eazinvoice_customer_refunds(company_id,id);
CREATE UNIQUE INDEX a2_vendor_refunds_company_id_uq ON eazinvoice_vendor_refunds(company_id,id);
CREATE UNIQUE INDEX a2_credit_notes_company_source_invoice_uq ON eazinvoice_credit_notes(company_id,id,source_invoice_id);
-- Historical credit-note and vendor-credit idempotency requirements.
CREATE UNIQUE INDEX a2_credit_notes_company_idempotency_uq ON eazinvoice_credit_notes(company_id,idempotency_key) WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
CREATE UNIQUE INDEX a2_vendor_credits_company_idempotency_uq ON eazinvoice_vendor_credits(company_id,idempotency_key) WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
-- Historical number constraints were unconditional; preserve that semantics.
CREATE UNIQUE INDEX a2_credit_notes_company_number_unconditional_uq ON eazinvoice_credit_notes(company_id,credit_note_number);
CREATE UNIQUE INDEX a2_vendor_credits_company_number_unconditional_uq ON eazinvoice_vendor_credits(company_id,vendor_credit_number);
-- Underlying transaction targets used by conditional composite FKs.
CREATE UNIQUE INDEX a2_invoices_company_customer_uq ON eazinvoice_invoices(company_id,id,customer_id);
CREATE UNIQUE INDEX a2_vendor_bills_company_vendor_uq ON eazinvoice_vendor_bills(company_id,id,vendor_id);
DO $$ BEGIN
  IF to_regclass('public.eazinvoice_payment_refund_reservations') IS NULL THEN
    RAISE EXCEPTION 'Candidate-only prerequisite missing: eazinvoice_payment_refund_reservations';
  END IF;
  EXECUTE 'CREATE UNIQUE INDEX a2_reservations_company_payment_uq ON eazinvoice_payment_refund_reservations(company_id,id,payment_id)';
END $$;
