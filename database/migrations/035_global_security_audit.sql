BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_global_security_audit_owner') THEN
    CREATE ROLE eazinvoice_global_security_audit_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_global_security_audit_writer') THEN
    CREATE ROLE eazinvoice_global_security_audit_writer LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.eazinvoice_global_security_audit_events (
  event_id uuid PRIMARY KEY,
  idempotency_key text NOT NULL UNIQUE,
  event_type text NOT NULL,
  actor_user_id text NOT NULL,
  target_user_id text,
  target_session_reference char(64) NOT NULL,
  business_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT eazinvoice_global_security_audit_session_ref_chk
    CHECK (target_session_reference ~ '^[0-9a-fA-F]{64}$')
);

ALTER TABLE public.eazinvoice_global_security_audit_events OWNER TO eazinvoice_global_security_audit_owner;

CREATE INDEX IF NOT EXISTS eazinvoice_global_security_audit_actor_idx
  ON public.eazinvoice_global_security_audit_events (actor_user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS eazinvoice_global_security_audit_target_idx
  ON public.eazinvoice_global_security_audit_events (target_session_reference, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.eazinvoice_global_security_audit_append_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'global security audit events are append-only';
END;
$$;

ALTER FUNCTION public.eazinvoice_global_security_audit_append_only() OWNER TO eazinvoice_global_security_audit_owner;
REVOKE ALL ON FUNCTION public.eazinvoice_global_security_audit_append_only() FROM PUBLIC;

DROP TRIGGER IF EXISTS eazinvoice_global_security_audit_no_update ON public.eazinvoice_global_security_audit_events;
CREATE TRIGGER eazinvoice_global_security_audit_no_update
  BEFORE UPDATE OR DELETE ON public.eazinvoice_global_security_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.eazinvoice_global_security_audit_append_only();

REVOKE ALL ON public.eazinvoice_global_security_audit_events FROM PUBLIC, eazinvoice_tenant_runtime, eazinvoice_session_lifecycle;
GRANT USAGE ON SCHEMA public TO eazinvoice_global_security_audit_writer;
GRANT INSERT ON public.eazinvoice_global_security_audit_events TO eazinvoice_global_security_audit_writer;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.eazinvoice_global_security_audit_events FROM eazinvoice_global_security_audit_writer;

-- The API startup validator reads only the migration ledger. This is not migration-management authority.
GRANT USAGE ON SCHEMA public TO eazinvoice_tenant_runtime;
GRANT SELECT ON TABLE public.eazinvoice_migrations TO eazinvoice_tenant_runtime;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.eazinvoice_migrations FROM eazinvoice_tenant_runtime;

INSERT INTO eazinvoice_migrations (migration_name)
VALUES ('035_global_security_audit')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
