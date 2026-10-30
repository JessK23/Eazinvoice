-- A.5C-1AQ-3 executable isolated candidate. Depends on 032 capability functions.
BEGIN;

CREATE TABLE IF NOT EXISTS public.eazinvoice_team_invitations (
  id text PRIMARY KEY,
  business_id text NOT NULL REFERENCES public.eazinvoice_businesses(id),
  invited_by_user_id text NOT NULL,
  recipient_email text NOT NULL,
  role text NOT NULL DEFAULT 'viewer',
  token_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  expires_at timestamptz NOT NULL,
  accepted_user_id text,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT eazinvoice_team_invitations_status_chk CHECK (status IN ('pending','accepted','cancelled','expired')),
  CONSTRAINT eazinvoice_team_invitations_role_chk CHECK (role IN ('accountant','accounts_assistant','billing_executive','auditor','viewer')),
  CONSTRAINT eazinvoice_team_invitations_token_hash_chk CHECK (length(token_hash) = 64)
);
CREATE UNIQUE INDEX IF NOT EXISTS eazinvoice_team_invitations_pending_email_idx ON public.eazinvoice_team_invitations (business_id, lower(recipient_email)) WHERE status = 'pending';
CREATE UNIQUE INDEX IF NOT EXISTS eazinvoice_team_invitations_token_hash_idx ON public.eazinvoice_team_invitations (token_hash);
CREATE INDEX IF NOT EXISTS eazinvoice_team_invitations_business_status_idx ON public.eazinvoice_team_invitations (business_id, status, expires_at);

ALTER TABLE public.eazinvoice_team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eazinvoice_team_invitations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eazinvoice_team_invitations_capability_isolation ON public.eazinvoice_team_invitations;
CREATE POLICY eazinvoice_team_invitations_capability_isolation ON public.eazinvoice_team_invitations
  USING (public.eazinvoice_tenant_capability_valid_for_business(business_id))
  WITH CHECK (public.eazinvoice_tenant_capability_valid_for_business(business_id));
REVOKE ALL ON public.eazinvoice_team_invitations FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.eazinvoice_team_invitations TO eazinvoice_tenant_runtime;
INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('033_team_member_invitations_capability') ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
