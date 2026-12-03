-- Authoritative KYC persistence and tenant-isolated verification state.
CREATE TABLE IF NOT EXISTS public.kyc_verification_cases (
  id text PRIMARY KEY, user_id text NOT NULL, business_id text,
  subscriber_type text NOT NULL, state text NOT NULL DEFAULT 'not_started',
  current_verification_state text NOT NULL DEFAULT 'not_started'
    CHECK (current_verification_state IN ('not_started','in_progress','pending_review','verified','rejected','exception_review','reevaluation_required')),
  current_verification_reason text, current_verification_updated_at timestamptz NOT NULL DEFAULT now(),
  current_decision_id text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.kyc_consents (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES public.kyc_verification_cases(id), user_id text NOT NULL,
  business_id text, provider text NOT NULL, purpose text NOT NULL, version text NOT NULL, granted_at timestamptz NOT NULL,
  expires_at timestamptz, withdrawn_at timestamptz, evidence_ref text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.kyc_provider_attempts (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES public.kyc_verification_cases(id), user_id text NOT NULL,
  business_id text, provider text NOT NULL, check_type text NOT NULL, outcome text NOT NULL, external_reference text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.kyc_evidence (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES public.kyc_verification_cases(id), user_id text NOT NULL,
  business_id text, provider text NOT NULL, evidence_type text NOT NULL, evidence_hash text NOT NULL,
  expires_at timestamptz, retention_deadline timestamptz, retention_hold boolean NOT NULL DEFAULT false,
  invalidated_at timestamptz, invalidation_reason text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.kyc_decisions (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES public.kyc_verification_cases(id), user_id text NOT NULL,
  business_id text, decision text NOT NULL, reason_code text NOT NULL, supersedes_id text REFERENCES public.kyc_decisions(id),
  actor_type text NOT NULL DEFAULT 'HUMAN', actor_id text NOT NULL DEFAULT 'fixture', is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.kyc_provider_events (
  id text PRIMARY KEY, provider text NOT NULL, external_event_id text NOT NULL,
  case_id text REFERENCES public.kyc_verification_cases(id), user_id text NOT NULL, business_id text,
  event_hash text NOT NULL, outcome text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, external_event_id)
);
CREATE INDEX IF NOT EXISTS kyc_cases_business_idx ON public.kyc_verification_cases (business_id, state);
CREATE INDEX IF NOT EXISTS kyc_cases_current_verification_idx ON public.kyc_verification_cases (business_id, current_verification_state);
CREATE INDEX IF NOT EXISTS kyc_consents_case_idx ON public.kyc_consents (case_id, expires_at);
CREATE INDEX IF NOT EXISTS kyc_evidence_case_idx ON public.kyc_evidence (case_id, expires_at);
CREATE INDEX IF NOT EXISTS kyc_decisions_case_idx ON public.kyc_decisions (case_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS kyc_decisions_one_current_idx ON public.kyc_decisions (case_id) WHERE is_current;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['kyc_verification_cases','kyc_consents','kyc_provider_attempts','kyc_evidence','kyc_decisions','kyc_provider_events'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I_read ON public.%I', t, t);
    EXECUTE format('CREATE POLICY %I_read ON public.%I USING (user_id = current_setting(''app.kyc_user_id'', true) AND (business_id IS NULL OR business_id = NULLIF(current_setting(''app.business_id'', true), '''')))', t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I_insert ON public.%I', t, t);
    EXECUTE format('CREATE POLICY %I_insert ON public.%I FOR INSERT WITH CHECK (user_id = current_setting(''app.kyc_user_id'', true) AND (business_id IS NULL OR business_id = NULLIF(current_setting(''app.business_id'', true), '''')))', t, t);
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.kyc_block_decision_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'KYC decisions are append-only' USING ERRCODE = '42501'; END; $$;
DROP TRIGGER IF EXISTS kyc_decisions_no_update ON public.kyc_decisions;
CREATE TRIGGER kyc_decisions_no_update BEFORE UPDATE OR DELETE ON public.kyc_decisions FOR EACH ROW EXECUTE FUNCTION public.kyc_block_decision_mutation();
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_tenant_runtime') THEN
    GRANT USAGE ON SCHEMA public TO eazinvoice_tenant_runtime;
    GRANT SELECT, INSERT, UPDATE ON public.kyc_verification_cases, public.kyc_consents, public.kyc_provider_attempts, public.kyc_evidence, public.kyc_decisions, public.kyc_provider_events TO eazinvoice_tenant_runtime;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_tenant_broker') THEN
    GRANT USAGE ON SCHEMA public TO eazinvoice_tenant_broker;
    GRANT SELECT, INSERT, UPDATE ON public.kyc_verification_cases, public.kyc_consents, public.kyc_provider_attempts, public.kyc_evidence, public.kyc_decisions, public.kyc_provider_events TO eazinvoice_tenant_broker;
  END IF;
END $$;
INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('042_kyc_authoritative_verification') ON CONFLICT (migration_name) DO NOTHING;
