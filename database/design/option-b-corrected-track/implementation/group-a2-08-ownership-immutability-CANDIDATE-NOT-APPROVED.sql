-- CANDIDATE ONLY; depends on authorized historical population and the shared function.
CREATE TRIGGER a2_vendor_bills_ownership_immutable BEFORE UPDATE ON eazinvoice_vendor_bills FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a2_credit_notes_ownership_immutable BEFORE UPDATE ON eazinvoice_credit_notes FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a2_vendor_credits_ownership_immutable BEFORE UPDATE ON eazinvoice_vendor_credits FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a2_payment_reversals_ownership_immutable BEFORE UPDATE ON eazinvoice_payment_reversals FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a2_vendor_payment_reversals_ownership_immutable BEFORE UPDATE ON eazinvoice_vendor_payment_reversals FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a2_customer_refunds_ownership_immutable BEFORE UPDATE ON eazinvoice_customer_refunds FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a2_vendor_refunds_ownership_immutable BEFORE UPDATE ON eazinvoice_vendor_refunds FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
DO $$ BEGIN
  IF to_regclass('public.eazinvoice_payment_refund_reservations') IS NOT NULL THEN CREATE TRIGGER a2_reservation_ownership_immutable BEFORE UPDATE ON eazinvoice_payment_refund_reservations FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable(); END IF;
  IF to_regclass('public.eazinvoice_candidate_allocation_reversals') IS NOT NULL THEN CREATE TRIGGER a2_candidate_allocation_reversal_ownership_immutable BEFORE UPDATE ON eazinvoice_candidate_allocation_reversals FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable(); END IF;
  IF to_regclass('public.eazinvoice_candidate_payment_reversals') IS NOT NULL THEN CREATE TRIGGER a2_candidate_payment_reversal_ownership_immutable BEFORE UPDATE ON eazinvoice_candidate_payment_reversals FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable(); END IF;
  IF to_regclass('public.eazinvoice_candidate_refund_events') IS NOT NULL THEN CREATE TRIGGER a2_candidate_refund_event_ownership_immutable BEFORE UPDATE ON eazinvoice_candidate_refund_events FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable(); END IF;
END $$;
