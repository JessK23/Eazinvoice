BEGIN;

-- Existing historical rows are audited separately before VALIDATE CONSTRAINT.
ALTER TABLE eazinvoice_payment_allocations
  DROP CONSTRAINT IF EXISTS eazinvoice_payment_allocations_business_required;
ALTER TABLE eazinvoice_payment_allocations
  ADD CONSTRAINT eazinvoice_payment_allocations_business_required
  CHECK (business_id IS NOT NULL) NOT VALID;

-- payment_id and invoice_id are already NOT NULL in migration 038; keep that
-- invariant explicit for future schema review.
ALTER TABLE eazinvoice_payment_allocations
  DROP CONSTRAINT IF EXISTS eazinvoice_payment_allocations_payment_required;
ALTER TABLE eazinvoice_payment_allocations
  ADD CONSTRAINT eazinvoice_payment_allocations_payment_required
  CHECK (payment_id IS NOT NULL AND invoice_id IS NOT NULL) NOT VALID;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('040_payment_allocation_nonnull_ownership')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
