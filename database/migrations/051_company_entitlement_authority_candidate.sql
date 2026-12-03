BEGIN;

-- Candidate only. This role is intentionally NOLOGIN until a separately
-- approved service connection is provisioned and independently verified.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_entitlement_reader') THEN
    CREATE ROLE eazinvoice_entitlement_reader NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
  END IF;
END $$;

REVOKE ALL ON public.eazinvoice_subscriptions,
  public.eazinvoice_business_profiles,
  public.eazinvoice_customers,
  public.eazinvoice_invoices,
  public.eazinvoice_team_members,
  public.eazinvoice_team_invitations
FROM eazinvoice_entitlement_reader;

CREATE OR REPLACE FUNCTION public.eazinvoice_entitlement_context_valid(
  p_user_id text,
  p_business_id text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.eazinvoice_business_profiles bp
    WHERE bp.id = p_business_id
      AND lower(coalesce(bp.status, 'active')) <> 'deleted'
      AND (
        bp.owner_user_id = p_user_id
        OR EXISTS (
          SELECT 1
          FROM public.eazinvoice_team_members tm
          WHERE tm.company_id = p_business_id
            AND tm.accepted_user_id = p_user_id
            AND lower(coalesce(tm.status, '')) = 'active'
            AND (tm.invite_expires_at IS NULL OR tm.invite_expires_at > clock_timestamp())
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.eazinvoice_entitlement_subscription(
  p_user_id text,
  p_business_id text
)
RETURNS TABLE(plan text, status text, expires_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT s.plan, s.status, s.expires_at
  FROM public.eazinvoice_subscriptions s
  WHERE public.eazinvoice_entitlement_context_valid(p_user_id, p_business_id)
    AND s.user_id = p_user_id
    AND s.business_id = p_business_id
  ORDER BY s.created_at DESC, s.id DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.eazinvoice_entitlement_usage(
  p_user_id text,
  p_business_id text
)
RETURNS TABLE(customer_count bigint, invoice_count bigint, active_member_count bigint, pending_invitation_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    (SELECT count(*) FROM public.eazinvoice_customers c
      WHERE c.company_id = p_business_id AND lower(coalesce(c.status, 'active')) <> 'deleted'),
    (SELECT count(*) FROM public.eazinvoice_invoices i
      WHERE i.company_id = p_business_id AND lower(coalesce(i.status, 'active')) <> 'deleted'),
    (SELECT count(*) FROM public.eazinvoice_team_members tm
      WHERE tm.company_id = p_business_id AND lower(coalesce(tm.status, '')) = 'active'),
    (SELECT count(*) FROM public.eazinvoice_team_invitations ti
      WHERE ti.business_id = p_business_id
        AND lower(coalesce(ti.status, '')) = 'pending'
        AND (ti.expires_at IS NULL OR ti.expires_at > clock_timestamp()))
  WHERE public.eazinvoice_entitlement_context_valid(p_user_id, p_business_id);
$$;

ALTER FUNCTION public.eazinvoice_entitlement_context_valid(text, text) OWNER TO eazinvoice_entitlement_reader;
ALTER FUNCTION public.eazinvoice_entitlement_subscription(text, text) OWNER TO eazinvoice_entitlement_reader;
ALTER FUNCTION public.eazinvoice_entitlement_usage(text, text) OWNER TO eazinvoice_entitlement_reader;

REVOKE ALL ON FUNCTION public.eazinvoice_entitlement_context_valid(text, text) FROM PUBLIC, eazinvoice_tenant_runtime;
REVOKE ALL ON FUNCTION public.eazinvoice_entitlement_subscription(text, text) FROM PUBLIC, eazinvoice_tenant_runtime;
REVOKE ALL ON FUNCTION public.eazinvoice_entitlement_usage(text, text) FROM PUBLIC, eazinvoice_tenant_runtime;
GRANT EXECUTE ON FUNCTION public.eazinvoice_entitlement_context_valid(text, text) TO eazinvoice_entitlement_reader;
GRANT EXECUTE ON FUNCTION public.eazinvoice_entitlement_subscription(text, text) TO eazinvoice_entitlement_reader;
GRANT EXECUTE ON FUNCTION public.eazinvoice_entitlement_usage(text, text) TO eazinvoice_entitlement_reader;

-- Intentionally not added to the authoritative migration manifest.
INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('051_company_entitlement_authority_candidate')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
