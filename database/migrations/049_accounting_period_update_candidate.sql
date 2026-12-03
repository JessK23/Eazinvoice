-- Candidate only. Not in the authoritative manifest and not approved for runtime execution.
BEGIN;

CREATE OR REPLACE FUNCTION public.eazinvoice_issue_tenant_capability_v1(
  p_user_id text, p_business_id text, p_requested_role text,
  p_operation text, p_expires_at timestamptz
)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_role text; v_body text; v_secret bytea;
BEGIN
  IF current_user <> 'eazinvoice_tenant_broker' THEN RAISE EXCEPTION 'capability issuer is broker-only'; END IF;
  IF p_user_id IS NULL OR p_business_id IS NULL OR p_requested_role IS NULL
     OR length(p_user_id) > 255 OR length(p_business_id) > 255 OR length(p_requested_role) > 64 OR length(p_operation) > 64
     OR p_operation NOT IN ('accounting-period:read','accounting-period:create','accounting-period:status','accounting-period:update')
     OR p_expires_at IS NULL OR p_expires_at <= clock_timestamp()
     OR p_expires_at > clock_timestamp() + interval '10 minutes'
     OR p_user_id ~ '[|]' OR p_business_id ~ '[|]' OR p_requested_role ~ '[|]' OR p_operation ~ '[|]'
  THEN RAISE EXCEPTION 'invalid capability request'; END IF;
  SELECT CASE WHEN b.owner_user_id = p_user_id THEN 'owner' ELSE tm.role END INTO v_role
    FROM public.eazinvoice_businesses b
    LEFT JOIN public.eazinvoice_team_members tm ON tm.business_id = b.id AND tm.accepted_user_id = p_user_id AND tm.status = 'active'
   WHERE b.id = p_business_id AND (b.owner_user_id = p_user_id OR tm.accepted_user_id = p_user_id);
  IF v_role IS NULL OR lower(v_role) <> lower(p_requested_role) THEN RAISE EXCEPTION 'active company authorization required'; END IF;
  SELECT secret INTO v_secret FROM public.eazinvoice_tenant_capability_secrets WHERE secret_id = 'active' AND active;
  IF v_secret IS NULL THEN RAISE EXCEPTION 'capability issuer is not configured'; END IF;
  v_body := 'v1|' || p_user_id || '|' || p_business_id || '|' || v_role || '|' || p_operation || '|' || floor(extract(epoch FROM p_expires_at))::bigint || '|' || encode(public.gen_random_bytes(12), 'hex');
  RETURN v_body || '.' || encode(public.hmac(convert_to(v_body, 'UTF8'), v_secret, 'sha256'), 'hex');
END; $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_tenant_capability_claims_for_operation(p_business_id text, p_required_operation text)
RETURNS TABLE(actor_user_id text, business_id text, role text, operation text, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_token text := current_setting('app.authz_capability', true); v_body text; v_signature text; v_secret bytea; v_parts text[]; v_exp bigint;
BEGIN
  IF p_required_operation NOT IN ('accounting-period:read','accounting-period:create','accounting-period:status','accounting-period:update') OR v_token IS NULL OR length(v_token) > 1100 OR position('.' IN v_token) < 2 THEN RETURN; END IF;
  v_body := split_part(v_token, '.', 1); v_signature := split_part(v_token, '.', 2); v_parts := string_to_array(v_body, '|');
  IF array_length(v_parts, 1) <> 7 OR v_parts[1] <> 'v1' OR v_parts[3] IS DISTINCT FROM p_business_id OR v_parts[5] IS DISTINCT FROM p_required_operation OR v_parts[2] = '' OR v_parts[4] = '' THEN RETURN; END IF;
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

CREATE OR REPLACE FUNCTION public.eazinvoice_create_accounting_period_v1(
  p_business_id text, p_period_type text, p_period_key text, p_financial_year text,
  p_start_date date, p_end_date date, p_notes text DEFAULT NULL
)
RETURNS TABLE(id text, business_id text, owner_user_id text, financial_year text, period_type text, period_key text, start_date date, end_date date, status text, notes text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_actor text; v_row record; v_existing record;
BEGIN
  SELECT actor_user_id INTO v_actor FROM public.eazinvoice_tenant_capability_claims_for_operation(p_business_id, 'accounting-period:create');
  IF v_actor IS NULL OR p_period_type IS NULL OR p_period_key IS NULL OR p_financial_year IS NULL OR p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date THEN RAISE EXCEPTION 'invalid accounting period'; END IF;
  SELECT * INTO v_existing FROM public.eazinvoice_accounting_periods WHERE business_id=p_business_id AND period_type=p_period_type AND period_key=p_period_key FOR UPDATE;
  IF FOUND THEN
    IF v_existing.financial_year IS NOT DISTINCT FROM p_financial_year AND v_existing.start_date IS NOT DISTINCT FROM p_start_date AND v_existing.end_date IS NOT DISTINCT FROM p_end_date AND v_existing.notes IS NOT DISTINCT FROM p_notes THEN
      id:=v_existing.id; business_id:=v_existing.business_id; owner_user_id:=v_existing.owner_user_id; financial_year:=v_existing.financial_year; period_type:=v_existing.period_type; period_key:=v_existing.period_key; start_date:=v_existing.start_date; end_date:=v_existing.end_date; status:=v_existing.status; notes:=v_existing.notes; RETURN NEXT; RETURN;
    END IF;
    RAISE EXCEPTION 'accounting period already exists with different values; use the approved update workflow';
  END IF;
  INSERT INTO public.eazinvoice_accounting_periods (id,business_id,owner_user_id,financial_year,period_type,period_key,start_date,end_date,status,notes,updated_at)
  VALUES (p_business_id || ':' || p_period_type || ':' || p_period_key,p_business_id,v_actor,p_financial_year,p_period_type,p_period_key,p_start_date,p_end_date,'open',p_notes,clock_timestamp())
  RETURNING * INTO v_row;
  id:=v_row.id; business_id:=v_row.business_id; owner_user_id:=v_row.owner_user_id; financial_year:=v_row.financial_year; period_type:=v_row.period_type; period_key:=v_row.period_key; start_date:=v_row.start_date; end_date:=v_row.end_date; status:=v_row.status; notes:=v_row.notes; RETURN NEXT;
END; $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_transition_accounting_period_v1(p_business_id text, p_period_id text, p_action text, p_reason text)
RETURNS TABLE(id text, business_id text, owner_user_id text, financial_year text, period_type text, period_key text, start_date date, end_date date, status text, notes text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_actor text; v_row record; v_previous text; v_next text;
BEGIN
  SELECT actor_user_id INTO v_actor FROM public.eazinvoice_tenant_capability_claims_for_operation(p_business_id, 'accounting-period:status');
  IF v_actor IS NULL OR nullif(trim(p_reason),'') IS NULL THEN RAISE EXCEPTION 'status capability and reason required'; END IF;
  v_next := CASE lower(trim(p_action)) WHEN 'soft_close' THEN 'soft_closed' WHEN 'close' THEN 'closed' WHEN 'reopen' THEN 'open' ELSE NULL END;
  IF v_next IS NULL THEN RAISE EXCEPTION 'unsupported accounting period transition'; END IF;
  SELECT status INTO v_previous FROM public.eazinvoice_accounting_periods WHERE id=p_period_id AND business_id=p_business_id FOR UPDATE;
  IF v_previous IS NULL OR (v_previous IN ('closed','soft_closed') AND v_next <> 'open') OR (v_previous = 'closed' AND v_next = 'open') THEN RAISE EXCEPTION 'accounting period transition requires approved elevated authorization'; END IF;
  UPDATE public.eazinvoice_accounting_periods SET status=v_next,updated_at=clock_timestamp(),closed_at=CASE WHEN v_next='closed' THEN clock_timestamp() ELSE closed_at END,closed_by_user_id=CASE WHEN v_next='closed' THEN v_actor ELSE closed_by_user_id END WHERE id=p_period_id AND business_id=p_business_id RETURNING * INTO v_row;
  INSERT INTO public.eazinvoice_accounting_period_history (id,business_id,accounting_period_id,action,previous_status,next_status,actor_user_id,reason,created_at) VALUES ('period-history:'||public.gen_random_uuid()::text,p_business_id,p_period_id,lower(trim(p_action)),v_previous,v_next,v_actor,p_reason,clock_timestamp());
  id:=v_row.id; business_id:=v_row.business_id; owner_user_id:=v_row.owner_user_id; financial_year:=v_row.financial_year; period_type:=v_row.period_type; period_key:=v_row.period_key; start_date:=v_row.start_date; end_date:=v_row.end_date; status:=v_row.status; notes:=v_row.notes; RETURN NEXT;
END; $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_update_accounting_period_v1(p_business_id text, p_period_id text, p_start_date date, p_end_date date, p_financial_year text, p_notes text)
RETURNS TABLE(id text, business_id text, owner_user_id text, financial_year text, period_type text, period_key text, start_date date, end_date date, status text, notes text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_actor text; v_row record; v_changed boolean;
BEGIN
  SELECT actor_user_id INTO v_actor FROM public.eazinvoice_tenant_capability_claims_for_operation(p_business_id, 'accounting-period:update');
  IF v_actor IS NULL OR p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date OR p_financial_year IS NULL THEN RAISE EXCEPTION 'update capability and valid period fields required'; END IF;
  SELECT * INTO v_row FROM public.eazinvoice_accounting_periods WHERE id=p_period_id AND business_id=p_business_id FOR UPDATE;
  IF NOT FOUND OR v_row.status <> 'open' THEN RAISE EXCEPTION 'only open accounting periods may be edited'; END IF;
  v_changed := v_row.start_date IS DISTINCT FROM p_start_date OR v_row.end_date IS DISTINCT FROM p_end_date OR v_row.financial_year IS DISTINCT FROM p_financial_year OR v_row.notes IS DISTINCT FROM p_notes;
  IF v_changed THEN
    UPDATE public.eazinvoice_accounting_periods SET start_date=p_start_date,end_date=p_end_date,financial_year=p_financial_year,notes=p_notes,updated_at=clock_timestamp() WHERE id=p_period_id AND business_id=p_business_id RETURNING * INTO v_row;
    INSERT INTO public.eazinvoice_accounting_period_history (id,business_id,accounting_period_id,action,previous_status,next_status,actor_user_id,reason,created_at) VALUES ('period-history:'||public.gen_random_uuid()::text,p_business_id,p_period_id,'update',v_row.status,v_row.status,v_actor,'accounting-period fields updated',clock_timestamp());
  END IF;
  id:=v_row.id; business_id:=v_row.business_id; owner_user_id:=v_row.owner_user_id; financial_year:=v_row.financial_year; period_type:=v_row.period_type; period_key:=v_row.period_key; start_date:=v_row.start_date; end_date:=v_row.end_date; status:=v_row.status; notes:=v_row.notes; RETURN NEXT;
END; $$;

ALTER FUNCTION public.eazinvoice_issue_tenant_capability_v1(text,text,text,text,timestamptz) OWNER TO eazinvoice_tenant_broker;
ALTER FUNCTION public.eazinvoice_tenant_capability_claims_for_operation(text,text) OWNER TO eazinvoice_tenant_broker;
ALTER FUNCTION public.eazinvoice_tenant_capability_valid_for_operation(text,text) OWNER TO eazinvoice_tenant_broker;
ALTER FUNCTION public.eazinvoice_create_accounting_period_v1(text,text,text,text,date,date,text) OWNER TO eazinvoice_accounting_writer;
ALTER FUNCTION public.eazinvoice_transition_accounting_period_v1(text,text,text,text) OWNER TO eazinvoice_accounting_writer;
ALTER FUNCTION public.eazinvoice_update_accounting_period_v1(text,text,date,date,text,text) OWNER TO eazinvoice_accounting_writer;

REVOKE ALL ON FUNCTION public.eazinvoice_update_accounting_period_v1(text,text,date,date,text,text) FROM PUBLIC, eazinvoice_tenant_runtime;
GRANT EXECUTE ON FUNCTION public.eazinvoice_update_accounting_period_v1(text,text,date,date,text,text) TO eazinvoice_tenant_runtime;
GRANT EXECUTE ON FUNCTION public.eazinvoice_tenant_capability_claims_for_operation(text,text) TO eazinvoice_accounting_writer;

DROP POLICY IF EXISTS eazinvoice_accounting_periods_writer_update ON public.eazinvoice_accounting_periods;
CREATE POLICY eazinvoice_accounting_periods_writer_update
  ON public.eazinvoice_accounting_periods
  FOR UPDATE TO eazinvoice_accounting_writer
  USING (public.eazinvoice_tenant_capability_valid_for_operation(business_id,'accounting-period:update'))
  WITH CHECK (public.eazinvoice_tenant_capability_valid_for_operation(business_id,'accounting-period:update'));

INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('049_accounting_period_update_candidate') ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
