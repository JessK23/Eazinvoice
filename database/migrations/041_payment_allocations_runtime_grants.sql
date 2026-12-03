BEGIN;

-- Migration 038 creates this table after the tenant-runtime grant loop in
-- migration 032.  The repository performs only tenant-scoped reads and
-- allocation inserts; RLS remains the authorization boundary.
GRANT SELECT, INSERT ON TABLE public.eazinvoice_payment_allocations
  TO eazinvoice_tenant_runtime;

REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.eazinvoice_payment_allocations
  FROM eazinvoice_tenant_runtime;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('041_payment_allocations_runtime_grants')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
