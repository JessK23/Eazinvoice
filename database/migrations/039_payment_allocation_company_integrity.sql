BEGIN;

-- Preflight before execution:
-- SELECT a.id FROM eazinvoice_payment_allocations a
-- LEFT JOIN eazinvoice_payments p ON p.id = a.payment_id AND p.business_id = a.business_id
-- LEFT JOIN eazinvoice_invoices i ON i.id = a.invoice_id AND i.business_id = a.business_id
-- WHERE p.id IS NULL OR i.id IS NULL;
-- This migration intentionally uses NOT VALID so historical conflicts are not silently changed.

CREATE UNIQUE INDEX IF NOT EXISTS eazinvoice_payments_business_id_id_uq
  ON eazinvoice_payments (business_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS eazinvoice_invoices_business_id_id_uq
  ON eazinvoice_invoices (business_id, id);

ALTER TABLE eazinvoice_payment_allocations
  DROP CONSTRAINT IF EXISTS eazinvoice_allocations_payment_business_fk;
ALTER TABLE eazinvoice_payment_allocations
  ADD CONSTRAINT eazinvoice_allocations_payment_business_fk
  FOREIGN KEY (business_id, payment_id)
  REFERENCES eazinvoice_payments (business_id, id)
  NOT VALID;

ALTER TABLE eazinvoice_payment_allocations
  DROP CONSTRAINT IF EXISTS eazinvoice_allocations_invoice_business_fk;
ALTER TABLE eazinvoice_payment_allocations
  ADD CONSTRAINT eazinvoice_allocations_invoice_business_fk
  FOREIGN KEY (business_id, invoice_id)
  REFERENCES eazinvoice_invoices (business_id, id)
  NOT VALID;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('039_payment_allocation_company_integrity')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
