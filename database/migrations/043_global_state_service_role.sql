-- Dedicated least-privilege global-state service role.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_global_state_service') THEN
    CREATE ROLE eazinvoice_global_state_service LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO eazinvoice_global_state_service;
REVOKE ALL ON public.eazinvoice_state_documents FROM PUBLIC, eazinvoice_tenant_runtime, eazinvoice_tenant_broker;
GRANT SELECT, INSERT, UPDATE ON public.eazinvoice_state_documents TO eazinvoice_global_state_service;

ALTER TABLE public.eazinvoice_state_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eazinvoice_state_documents FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eazinvoice_state_documents_service_only ON public.eazinvoice_state_documents;
CREATE POLICY eazinvoice_state_documents_service_only
  ON public.eazinvoice_state_documents
  FOR ALL
  TO eazinvoice_global_state_service
  USING (current_user = 'eazinvoice_global_state_service')
  WITH CHECK (current_user = 'eazinvoice_global_state_service');

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('043_global_state_service_role')
ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
