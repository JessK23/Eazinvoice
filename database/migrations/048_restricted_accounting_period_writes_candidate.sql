-- Candidate only: restricted accounting-period write boundary.
-- Not in the authoritative manifest and not for production activation.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_accounting_writer') THEN
    CREATE ROLE eazinvoice_accounting_writer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
  IF to_regprocedure('public.eazinvoice_tenant_capability_claims_for_operation(text,text)') IS NULL THEN
    RAISE EXCEPTION 'Migration 046 operation claims function is required';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_create_accounting_period_v1(
  p_business_id text, p_period_type text, p_period_key text,
  p_financial_year text, p_start_date date, p_end_date date, p_notes text DEFAULT NULL
)
RETURNS TABLE(id text, business_id text, owner_user_id text, financial_year text, period_type text,
  period_key text, start_date date, end_date date, status text, notes text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_actor text; v_claim_business text; v_role text; v_row record; v_id text;
BEGIN
  SELECT c.actor_user_id, c.business_id, c.role INTO v_actor, v_claim_business, v_role
    FROM public.eazinvoice_tenant_capability_claims_for_operation(p_business_id, 'accounting-period:create') c;
  IF v_claim_business IS NULL OR v_claim_business IS DISTINCT FROM p_business_id THEN RAISE EXCEPTION 'create capability required'; END IF;
  IF p_period_type IS NULL OR p_period_key IS NULL OR p_financial_year IS NULL OR p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date THEN RAISE EXCEPTION 'invalid accounting period'; END IF;
  v_id := p_business_id || ':' || p_period_type || ':' || p_period_key;
  IF EXISTS (SELECT 1 FROM public.eazinvoice_accounting_periods WHERE business_id=p_business_id AND period_type=p_period_type AND period_key=p_period_key) THEN
    RAISE EXCEPTION 'accounting period already exists; use the approved update workflow';
  END IF;
  INSERT INTO public.eazinvoice_accounting_periods (id,business_id,owner_user_id,financial_year,period_type,period_key,start_date,end_date,status,notes,updated_at)
    VALUES (v_id,p_business_id,v_actor,p_financial_year,p_period_type,p_period_key,p_start_date,p_end_date,'open',p_notes,clock_timestamp())
    RETURNING eazinvoice_accounting_periods.id,eazinvoice_accounting_periods.business_id,eazinvoice_accounting_periods.owner_user_id,eazinvoice_accounting_periods.financial_year,eazinvoice_accounting_periods.period_type,eazinvoice_accounting_periods.period_key,eazinvoice_accounting_periods.start_date,eazinvoice_accounting_periods.end_date,eazinvoice_accounting_periods.status,eazinvoice_accounting_periods.notes INTO v_row;
  id:=v_row.id; business_id:=v_row.business_id; owner_user_id:=v_row.owner_user_id; financial_year:=v_row.financial_year; period_type:=v_row.period_type; period_key:=v_row.period_key; start_date:=v_row.start_date; end_date:=v_row.end_date; status:=v_row.status; notes:=v_row.notes; RETURN NEXT;
END; $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_transition_accounting_period_v1(
  p_business_id text, p_period_id text, p_action text, p_reason text
)
RETURNS TABLE(id text, business_id text, owner_user_id text, financial_year text, period_type text,
  period_key text, start_date date, end_date date, status text, notes text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_actor text; v_claim_business text; v_next text; v_row record; v_previous text;
BEGIN
  SELECT c.actor_user_id, c.business_id INTO v_actor, v_claim_business
    FROM public.eazinvoice_tenant_capability_claims_for_operation(p_business_id, 'accounting-period:status') c;
  IF v_claim_business IS NULL OR v_claim_business IS DISTINCT FROM p_business_id THEN RAISE EXCEPTION 'status capability required'; END IF;
  v_next := CASE lower(trim(p_action)) WHEN 'soft_close' THEN 'soft_closed' WHEN 'close' THEN 'closed' WHEN 'reopen' THEN 'open' ELSE NULL END;
  IF v_next IS NULL OR nullif(trim(p_reason),'') IS NULL THEN RAISE EXCEPTION 'invalid accounting period transition'; END IF;
  SELECT status INTO v_previous FROM public.eazinvoice_accounting_periods WHERE id=p_period_id AND business_id=p_business_id FOR UPDATE;
  IF v_previous IS NULL THEN RAISE EXCEPTION 'accounting period not found in this company'; END IF;
  IF v_previous IN ('closed','soft_closed') AND v_next <> 'open' THEN RAISE EXCEPTION 'invalid accounting period transition'; END IF;
  UPDATE public.eazinvoice_accounting_periods SET status=v_next,updated_at=clock_timestamp(),closed_at=CASE WHEN v_next='closed' THEN clock_timestamp() ELSE closed_at END,closed_by_user_id=CASE WHEN v_next='closed' THEN v_actor ELSE closed_by_user_id END,reopened_at=CASE WHEN v_next='open' THEN clock_timestamp() ELSE reopened_at END,reopened_by_user_id=CASE WHEN v_next='open' THEN v_actor ELSE reopened_by_user_id END WHERE id=p_period_id AND business_id=p_business_id
    RETURNING eazinvoice_accounting_periods.id,eazinvoice_accounting_periods.business_id,eazinvoice_accounting_periods.owner_user_id,eazinvoice_accounting_periods.financial_year,eazinvoice_accounting_periods.period_type,eazinvoice_accounting_periods.period_key,eazinvoice_accounting_periods.start_date,eazinvoice_accounting_periods.end_date,eazinvoice_accounting_periods.status,eazinvoice_accounting_periods.notes INTO v_row;
  INSERT INTO public.eazinvoice_accounting_period_history (id,business_id,accounting_period_id,action,next_status,actor_user_id,reason,created_at) VALUES ('period-history:'||gen_random_uuid()::text,p_business_id,p_period_id,lower(trim(p_action)),v_next,v_actor,p_reason,clock_timestamp());
  id:=v_row.id; business_id:=v_row.business_id; owner_user_id:=v_row.owner_user_id; financial_year:=v_row.financial_year; period_type:=v_row.period_type; period_key:=v_row.period_key; start_date:=v_row.start_date; end_date:=v_row.end_date; status:=v_row.status; notes:=v_row.notes; RETURN NEXT;
END; $$;

ALTER FUNCTION public.eazinvoice_create_accounting_period_v1(text,text,text,text,date,date,text) OWNER TO eazinvoice_accounting_writer;
ALTER FUNCTION public.eazinvoice_transition_accounting_period_v1(text,text,text,text) OWNER TO eazinvoice_accounting_writer;
REVOKE ALL ON FUNCTION public.eazinvoice_create_accounting_period_v1(text,text,text,text,date,date,text) FROM PUBLIC, eazinvoice_tenant_runtime;
REVOKE ALL ON FUNCTION public.eazinvoice_transition_accounting_period_v1(text,text,text,text) FROM PUBLIC, eazinvoice_tenant_runtime;
GRANT EXECUTE ON FUNCTION public.eazinvoice_create_accounting_period_v1(text,text,text,text,date,date,text) TO eazinvoice_tenant_runtime;
GRANT EXECUTE ON FUNCTION public.eazinvoice_transition_accounting_period_v1(text,text,text,text) TO eazinvoice_tenant_runtime;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.eazinvoice_accounting_periods, public.eazinvoice_accounting_period_history FROM eazinvoice_tenant_runtime;
GRANT USAGE ON SCHEMA public TO eazinvoice_accounting_writer;
GRANT SELECT, INSERT, UPDATE ON public.eazinvoice_accounting_periods TO eazinvoice_accounting_writer;
GRANT INSERT ON public.eazinvoice_accounting_period_history TO eazinvoice_accounting_writer;
GRANT EXECUTE ON FUNCTION public.eazinvoice_tenant_capability_claims_for_operation(text,text) TO eazinvoice_accounting_writer;

DROP POLICY IF EXISTS eazinvoice_accounting_periods_writer_create ON public.eazinvoice_accounting_periods;
DROP POLICY IF EXISTS eazinvoice_accounting_periods_writer_status ON public.eazinvoice_accounting_periods;
CREATE POLICY eazinvoice_accounting_periods_writer_create ON public.eazinvoice_accounting_periods FOR INSERT TO eazinvoice_accounting_writer WITH CHECK (public.eazinvoice_tenant_capability_valid_for_operation(business_id,'accounting-period:create'));
CREATE POLICY eazinvoice_accounting_periods_writer_status_select ON public.eazinvoice_accounting_periods FOR SELECT TO eazinvoice_accounting_writer USING (public.eazinvoice_tenant_capability_valid_for_operation(business_id,'accounting-period:status'));
CREATE POLICY eazinvoice_accounting_periods_writer_status_update ON public.eazinvoice_accounting_periods FOR UPDATE TO eazinvoice_accounting_writer USING (public.eazinvoice_tenant_capability_valid_for_operation(business_id,'accounting-period:status')) WITH CHECK (public.eazinvoice_tenant_capability_valid_for_operation(business_id,'accounting-period:status'));

DROP POLICY IF EXISTS eazinvoice_accounting_period_history_writer_status ON public.eazinvoice_accounting_period_history;
CREATE POLICY eazinvoice_accounting_period_history_writer_status
  ON public.eazinvoice_accounting_period_history
  FOR INSERT TO eazinvoice_accounting_writer
  WITH CHECK (public.eazinvoice_tenant_capability_valid_for_operation(business_id,'accounting-period:status'));

INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('048_restricted_accounting_period_writes_candidate') ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
