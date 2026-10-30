-- A.5C-1AQ-3 executable isolated candidate. Administrator only.
-- Requires historical-data preflight before any production rollout.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_tenant_runtime') THEN
    CREATE ROLE eazinvoice_tenant_runtime LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_tenant_broker') THEN
    CREATE ROLE eazinvoice_tenant_broker LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.eazinvoice_tenant_capability_secrets (
  secret_id text PRIMARY KEY,
  secret bytea NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.eazinvoice_tenant_capability_secrets (secret_id, secret)
VALUES ('active', public.gen_random_bytes(32)) ON CONFLICT (secret_id) DO NOTHING;
ALTER TABLE public.eazinvoice_tenant_capability_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eazinvoice_tenant_capability_secrets FORCE ROW LEVEL SECURITY;
ALTER TABLE public.eazinvoice_tenant_capability_secrets OWNER TO eazinvoice_tenant_broker;
REVOKE ALL ON public.eazinvoice_tenant_capability_secrets FROM PUBLIC, eazinvoice_tenant_runtime;
GRANT SELECT ON public.eazinvoice_tenant_capability_secrets TO eazinvoice_tenant_broker;
DROP POLICY IF EXISTS eazinvoice_capability_secret_broker_only ON public.eazinvoice_tenant_capability_secrets;
CREATE POLICY eazinvoice_capability_secret_broker_only ON public.eazinvoice_tenant_capability_secrets
  FOR SELECT TO eazinvoice_tenant_broker USING (current_user = 'eazinvoice_tenant_broker');

CREATE OR REPLACE FUNCTION public.eazinvoice_issue_tenant_capability(p_user_id text, p_business_id text, p_requested_role text, p_expires_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_role text; v_body text; v_secret bytea;
BEGIN
  IF current_user <> 'eazinvoice_tenant_broker' THEN RAISE EXCEPTION 'trusted broker role required'; END IF;
  IF p_user_id IS NULL OR p_business_id IS NULL OR p_expires_at IS NULL OR p_expires_at <= clock_timestamp() OR p_expires_at > clock_timestamp() + interval '10 minutes' OR p_user_id ~ '[|]' OR p_business_id ~ '[|]' OR coalesce(p_requested_role, '') ~ '[|]' THEN RAISE EXCEPTION 'invalid capability request'; END IF;
  SELECT CASE WHEN b.owner_user_id = p_user_id THEN 'owner' ELSE tm.role END INTO v_role
  FROM public.eazinvoice_businesses AS b LEFT JOIN public.eazinvoice_team_members AS tm ON tm.business_id = b.id AND tm.accepted_user_id = p_user_id AND tm.status = 'active'
  WHERE b.id = p_business_id AND (b.owner_user_id = p_user_id OR tm.accepted_user_id = p_user_id);
  IF v_role IS NULL OR (p_requested_role IS NOT NULL AND lower(p_requested_role) <> lower(v_role)) THEN RAISE EXCEPTION 'active company authorization required'; END IF;
  SELECT secret INTO v_secret FROM public.eazinvoice_tenant_capability_secrets WHERE secret_id = 'active' AND active;
  IF v_secret IS NULL THEN RAISE EXCEPTION 'capability issuer is not configured'; END IF;
  v_body := p_user_id || '|' || p_business_id || '|' || v_role || '|' || floor(extract(epoch FROM p_expires_at))::bigint || '|' || encode(public.gen_random_bytes(12), 'hex');
  RETURN v_body || '.' || encode(public.hmac(convert_to(v_body, 'UTF8'), v_secret, 'sha256'), 'hex');
END; $$;

CREATE OR REPLACE FUNCTION public.eazinvoice_tenant_capability_valid_for_business(p_business_id text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_token text := current_setting('app.authz_capability', true); v_body text; v_signature text; v_secret bytea; v_parts text[]; v_exp bigint;
BEGIN
  IF v_token IS NULL OR position('.' IN v_token) < 2 THEN RETURN false; END IF;
  v_body := split_part(v_token, '.', 1); v_signature := split_part(v_token, '.', 2); v_parts := string_to_array(v_body, '|');
  IF array_length(v_parts, 1) <> 5 OR v_parts[2] IS DISTINCT FROM p_business_id OR v_parts[1] = '' OR v_parts[3] = '' OR v_parts[5] = '' THEN RETURN false; END IF;
  BEGIN v_exp := v_parts[4]::bigint; EXCEPTION WHEN others THEN RETURN false; END;
  IF to_timestamp(v_exp) <= clock_timestamp() THEN RETURN false; END IF;
  SELECT secret INTO v_secret FROM public.eazinvoice_tenant_capability_secrets WHERE secret_id = 'active' AND active;
  RETURN v_secret IS NOT NULL AND encode(public.hmac(convert_to(v_body, 'UTF8'), v_secret, 'sha256'), 'hex') = lower(v_signature);
END; $$;

ALTER FUNCTION public.eazinvoice_issue_tenant_capability(text, text, text, timestamptz) OWNER TO eazinvoice_tenant_broker;
ALTER FUNCTION public.eazinvoice_tenant_capability_valid_for_business(text) OWNER TO eazinvoice_tenant_broker;
REVOKE ALL ON FUNCTION public.eazinvoice_issue_tenant_capability(text, text, text, timestamptz) FROM PUBLIC, eazinvoice_tenant_runtime;
REVOKE ALL ON FUNCTION public.eazinvoice_tenant_capability_valid_for_business(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.eazinvoice_issue_tenant_capability(text, text, text, timestamptz) TO eazinvoice_tenant_broker;
GRANT EXECUTE ON FUNCTION public.eazinvoice_tenant_capability_valid_for_business(text) TO eazinvoice_tenant_runtime;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_records','eazinvoice_business_profiles','eazinvoice_customers','eazinvoice_vendors','eazinvoice_invoices','eazinvoice_purchase_orders','eazinvoice_payments','eazinvoice_subscriptions','eazinvoice_reports','eazinvoice_team_members','eazinvoice_approval_requests','eazinvoice_api_keys','eazinvoice_business_settings','eazinvoice_compliance_tasks','eazinvoice_business_audit_events','eazinvoice_ledger_accounts','eazinvoice_ledger_transactions','eazinvoice_ledger_entries','eazinvoice_journal_entries','eazinvoice_journal_lines','eazinvoice_accounting_periods','eazinvoice_accounting_period_history','eazinvoice_financial_events','eazinvoice_financial_years','eazinvoice_year_end_closes','eazinvoice_year_end_close_history','eazinvoice_opening_balance_sets','eazinvoice_opening_balance_details','eazinvoice_bank_accounts','eazinvoice_bank_statement_import_batches','eazinvoice_bank_statement_lines','eazinvoice_bank_reconciliation_matches','eazinvoice_credit_notes','eazinvoice_vendor_credits','eazinvoice_customer_refunds','eazinvoice_vendor_bills','eazinvoice_vendor_payment_reversals','eazinvoice_vendor_refunds','eazinvoice_payment_reversals','eazinvoice_tax_registrations','eazinvoice_tds_transactions','eazinvoice_transaction_compliance_snapshots','eazinvoice_compliance_obligations','eazinvoice_financial_divergence_checks','eazinvoice_business_number_counters','eazinvoice_accounting_authority_migrations','eazinvoice_accounting_authority_mappings'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name='business_id') THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS eazinvoice_tenant_isolation ON public.%I', t);
      EXECUTE format('DROP POLICY IF EXISTS eazinvoice_capability_tenant_isolation ON public.%I', t);
      EXECUTE format('CREATE POLICY eazinvoice_capability_tenant_isolation ON public.%I USING (public.eazinvoice_tenant_capability_valid_for_business(business_id)) WITH CHECK (public.eazinvoice_tenant_capability_valid_for_business(business_id))', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO eazinvoice_tenant_runtime', t);
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_businesses','eazinvoice_team_members'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT ON public.%I TO eazinvoice_tenant_broker', t);
      EXECUTE format('DROP POLICY IF EXISTS eazinvoice_capability_broker_identity_read ON public.%I', t);
      EXECUTE format('CREATE POLICY eazinvoice_capability_broker_identity_read ON public.%I FOR SELECT TO eazinvoice_tenant_broker USING (current_user = ''eazinvoice_tenant_broker'')', t);
    END IF;
  END LOOP;
END $$;

REVOKE CREATE ON SCHEMA public FROM eazinvoice_tenant_runtime;
GRANT USAGE ON SCHEMA public TO eazinvoice_tenant_runtime;
INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('032_tenant_authorization_capability') ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
