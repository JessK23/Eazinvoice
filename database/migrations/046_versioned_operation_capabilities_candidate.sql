-- Candidate only: operation-bound tenant capabilities. Not in the approved manifest.
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.eazinvoice_tenant_capability_valid_for_business(text)') IS NULL THEN
    RAISE EXCEPTION 'Migration 032 company capability validator is required';
  END IF;
  IF to_regclass('public.eazinvoice_tenant_capability_secrets') IS NULL THEN
    RAISE EXCEPTION 'Migration 032 capability secret table is required';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_issue_tenant_capability_v1(
  p_user_id text, p_business_id text, p_requested_role text,
  p_operation text, p_expires_at timestamptz
)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_role text; v_body text; v_secret bytea;
BEGIN
  IF current_user <> 'eazinvoice_tenant_broker' THEN RAISE EXCEPTION 'trusted broker role required'; END IF;
  IF p_user_id IS NULL OR p_business_id IS NULL OR p_requested_role IS NULL OR p_operation IS NULL
     OR length(p_user_id) > 255 OR length(p_business_id) > 255 OR length(p_requested_role) > 64
     OR length(p_operation) > 64
     OR p_expires_at IS NULL OR p_expires_at <= clock_timestamp()
     OR p_expires_at > clock_timestamp() + interval '10 minutes'
     OR p_user_id ~ '[|]' OR p_business_id ~ '[|]' OR p_requested_role ~ '[|]' OR p_operation ~ '[|]'
     OR p_operation NOT IN ('accounting-period:read','accounting-period:create','accounting-period:status')
  THEN RAISE EXCEPTION 'invalid capability request'; END IF;
  SELECT CASE WHEN b.owner_user_id = p_user_id THEN 'owner' ELSE tm.role END INTO v_role
    FROM public.eazinvoice_businesses b
    LEFT JOIN public.eazinvoice_team_members tm ON tm.business_id = b.id AND tm.accepted_user_id = p_user_id AND tm.status = 'active'
   WHERE b.id = p_business_id AND (b.owner_user_id = p_user_id OR tm.accepted_user_id = p_user_id);
  IF v_role IS NULL OR lower(v_role) <> lower(p_requested_role) THEN RAISE EXCEPTION 'active company authorization required'; END IF;
  SELECT secret INTO v_secret FROM public.eazinvoice_tenant_capability_secrets WHERE secret_id = 'active' AND active;
  IF v_secret IS NULL THEN RAISE EXCEPTION 'capability issuer is not configured'; END IF;
  v_body := 'v1|' || p_user_id || '|' || p_business_id || '|' || v_role || '|' || p_operation || '|' || floor(extract(epoch FROM p_expires_at))::bigint || '|' || encode(public.gen_random_bytes(12), 'hex');
  IF length(v_body) > 1024 THEN RAISE EXCEPTION 'capability body is too large'; END IF;
  RETURN v_body || '.' || encode(public.hmac(convert_to(v_body, 'UTF8'), v_secret, 'sha256'), 'hex');
END; $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_tenant_capability_claims_for_operation(
  p_business_id text, p_required_operation text
)
RETURNS TABLE(actor_user_id text, business_id text, role text, operation text, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_token text := current_setting('app.authz_capability', true); v_body text; v_signature text; v_secret bytea; v_parts text[]; v_exp bigint;
BEGIN
  IF p_required_operation NOT IN ('accounting-period:read','accounting-period:create','accounting-period:status') OR v_token IS NULL OR length(v_token) > 1100 OR position('.' IN v_token) < 2 THEN RETURN; END IF;
  v_body := split_part(v_token, '.', 1); v_signature := split_part(v_token, '.', 2); v_parts := string_to_array(v_body, '|');
  IF array_length(v_parts, 1) <> 7 OR v_parts[1] <> 'v1' OR length(v_parts[2]) > 255 OR length(v_parts[3]) > 255 OR length(v_parts[4]) > 64 OR length(v_parts[5]) > 64 OR length(v_parts[7]) <> 24 OR v_parts[3] IS DISTINCT FROM p_business_id OR v_parts[5] IS DISTINCT FROM p_required_operation OR v_parts[2] = '' OR v_parts[4] = '' OR v_parts[7] = '' THEN RETURN; END IF;
  BEGIN v_exp := v_parts[6]::bigint; EXCEPTION WHEN others THEN RETURN; END;
  IF to_timestamp(v_exp) <= clock_timestamp() THEN RETURN; END IF;
  SELECT secret INTO v_secret FROM public.eazinvoice_tenant_capability_secrets WHERE secret_id = 'active' AND active;
  IF v_secret IS NULL OR encode(public.hmac(convert_to(v_body, 'UTF8'), v_secret, 'sha256'), 'hex') <> lower(v_signature) THEN RETURN; END IF;
  actor_user_id := v_parts[2]; business_id := v_parts[3]; role := v_parts[4]; operation := v_parts[5]; expires_at := to_timestamp(v_exp); RETURN NEXT;
END; $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_tenant_capability_valid_for_operation(p_business_id text, p_required_operation text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.eazinvoice_tenant_capability_claims_for_operation($1, $2));
$$;

ALTER FUNCTION public.eazinvoice_issue_tenant_capability_v1(text,text,text,text,timestamptz) OWNER TO eazinvoice_tenant_broker;
ALTER FUNCTION public.eazinvoice_tenant_capability_claims_for_operation(text,text) OWNER TO eazinvoice_tenant_broker;
ALTER FUNCTION public.eazinvoice_tenant_capability_valid_for_operation(text,text) OWNER TO eazinvoice_tenant_broker;
REVOKE ALL ON FUNCTION public.eazinvoice_issue_tenant_capability_v1(text,text,text,text,timestamptz) FROM PUBLIC, eazinvoice_tenant_runtime;
REVOKE ALL ON FUNCTION public.eazinvoice_tenant_capability_claims_for_operation(text,text) FROM PUBLIC, eazinvoice_tenant_runtime;
REVOKE ALL ON FUNCTION public.eazinvoice_tenant_capability_valid_for_operation(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.eazinvoice_issue_tenant_capability_v1(text,text,text,text,timestamptz) TO eazinvoice_tenant_broker;
GRANT EXECUTE ON FUNCTION public.eazinvoice_tenant_capability_valid_for_operation(text,text) TO eazinvoice_tenant_runtime;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('046_versioned_operation_capabilities_candidate') ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
