-- Forward-only candidate. Requires the dedicated session-lifecycle identity.
BEGIN;

CREATE TABLE IF NOT EXISTS public.eazinvoice_authoritative_sessions (
  session_id_hash bytea PRIMARY KEY,
  user_id text NOT NULL REFERENCES public.eazinvoice_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT eazinvoice_sessions_hash_len CHECK (octet_length(session_id_hash) = 32),
  CONSTRAINT eazinvoice_sessions_expiry_chk CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS eazinvoice_sessions_user_idx
  ON public.eazinvoice_authoritative_sessions (user_id, expires_at);
CREATE INDEX IF NOT EXISTS eazinvoice_sessions_active_idx
  ON public.eazinvoice_authoritative_sessions (session_id_hash, expires_at)
  WHERE revoked_at IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_session_lifecycle') THEN
    CREATE ROLE eazinvoice_session_lifecycle LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_session_registry_owner') THEN
    CREATE ROLE eazinvoice_session_registry_owner NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
  END IF;
END $$;

ALTER TABLE public.eazinvoice_authoritative_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eazinvoice_authoritative_sessions FORCE ROW LEVEL SECURITY;
-- Keep ownership separate so the login role cannot inherit the owner's implicit
-- ALL privileges (including DELETE) despite the explicit GRANT restrictions.
ALTER TABLE public.eazinvoice_authoritative_sessions OWNER TO eazinvoice_session_registry_owner;
CREATE POLICY eazinvoice_session_lifecycle_self_access
  ON public.eazinvoice_authoritative_sessions
  FOR ALL TO eazinvoice_session_lifecycle
  USING (current_user = 'eazinvoice_session_lifecycle')
  WITH CHECK (current_user = 'eazinvoice_session_lifecycle');
REVOKE ALL ON public.eazinvoice_authoritative_sessions FROM PUBLIC, eazinvoice_tenant_runtime;
GRANT USAGE ON SCHEMA public TO eazinvoice_session_lifecycle;
GRANT SELECT, INSERT, UPDATE ON public.eazinvoice_authoritative_sessions TO eazinvoice_session_lifecycle;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('034_authoritative_sessions') ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
