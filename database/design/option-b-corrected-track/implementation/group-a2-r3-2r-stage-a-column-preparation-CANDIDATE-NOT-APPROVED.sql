-- CANDIDATE ONLY; R3-A Stage A. No numbered migration and not executable.
-- Extracted from the frozen R3.2R combined structural source (lines 5-9, 23-29,
-- 46-51 and 71). Historical mapping and writer compatibility remain required.

ALTER TABLE IF EXISTS eazinvoice_payment_refund_reservations ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE IF EXISTS eazinvoice_candidate_allocation_reversals ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE IF EXISTS eazinvoice_candidate_payment_reversals ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE IF EXISTS eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE eazinvoice_payments ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_payments ADD COLUMN IF NOT EXISTS vendor_id text;
ALTER TABLE eazinvoice_payments ADD COLUMN IF NOT EXISTS customer_id text;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_vendor_refunds ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_payment_reversals ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_customer_refunds ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS provider_namespace text;
ALTER TABLE eazinvoice_payment_refund_reservations ADD COLUMN IF NOT EXISTS allocation_present boolean GENERATED ALWAYS AS (allocation_id IS NOT NULL) STORED;
ALTER TABLE eazinvoice_payment_refund_reservations ADD COLUMN IF NOT EXISTS allocation_identity text GENERATED ALWAYS AS (COALESCE(allocation_id,'')) STORED;
ALTER TABLE eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS reservation_allocation_id text;
ALTER TABLE eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS allocation_present boolean GENERATED ALWAYS AS (allocation_id IS NOT NULL) STORED;
ALTER TABLE eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS allocation_identity text GENERATED ALWAYS AS (COALESCE(allocation_id,'')) STORED;
ALTER TABLE eazinvoice_payment_reversals ADD COLUMN IF NOT EXISTS customer_id text;
