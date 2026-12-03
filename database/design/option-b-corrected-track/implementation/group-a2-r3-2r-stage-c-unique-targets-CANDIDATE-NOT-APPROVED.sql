-- CANDIDATE ONLY; R3-A Stage C. No numbered migration and not executable.
-- Historical duplicate audit and mapping must pass before this stage.
CREATE UNIQUE INDEX IF NOT EXISTS a2r_alloc_company_id_payment_uq ON eazinvoice_payment_allocations(company_id,id,payment_id);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_alloc_company_id_payment_invoice_uq ON eazinvoice_payment_allocations(company_id,id,payment_id,invoice_id);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_payment_company_id_direction_general_uq ON eazinvoice_payments(company_id,id,payment_direction);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_payment_company_id_direction_customer_uq ON eazinvoice_payments(company_id,id,payment_direction,customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_payment_company_id_direction_uq ON eazinvoice_payments(company_id,id,payment_direction,vendor_bill_id,vendor_id);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_reservation_exact_identity_uq ON eazinvoice_payment_refund_reservations(company_id,id,payment_id,allocation_present,allocation_identity);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_provider_event_namespace_uq ON eazinvoice_candidate_refund_events(provider_namespace,provider_event_id) WHERE provider_namespace IS NOT NULL AND provider_event_id IS NOT NULL;
