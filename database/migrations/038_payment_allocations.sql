BEGIN;

CREATE TABLE IF NOT EXISTS eazinvoice_payment_allocations (
  id text PRIMARY KEY,
  business_id text NOT NULL,
  payment_id text NOT NULL REFERENCES eazinvoice_payments(id),
  invoice_id text NOT NULL REFERENCES eazinvoice_invoices(id),
  allocated_amount numeric(14,2) NOT NULL CHECK (allocated_amount > 0),
  currency text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  idempotency_key text NOT NULL,
  reversed_by_allocation_id text REFERENCES eazinvoice_payment_allocations(id),
  created_by_user_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS eazinvoice_payment_allocations_payment_idx
  ON eazinvoice_payment_allocations (business_id, payment_id, status);
CREATE INDEX IF NOT EXISTS eazinvoice_payment_allocations_invoice_idx
  ON eazinvoice_payment_allocations (business_id, invoice_id, status);

ALTER TABLE eazinvoice_payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE eazinvoice_payment_allocations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eazinvoice_payment_allocations_tenant ON eazinvoice_payment_allocations;
CREATE POLICY eazinvoice_payment_allocations_tenant ON eazinvoice_payment_allocations
  USING (public.eazinvoice_tenant_capability_valid_for_business(business_id))
  WITH CHECK (public.eazinvoice_tenant_capability_valid_for_business(business_id));

-- Read-only duplicate/conflict audit before any future gateway uniqueness constraint.
-- SELECT business_id, provider, provider_payment_id, count(*)
-- FROM eazinvoice_payments WHERE provider_payment_id IS NOT NULL
-- GROUP BY business_id, provider, provider_payment_id HAVING count(*) > 1;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('038_payment_allocations')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
