-- KYC-2C disposable fixture only. Do not register in the application migration manifest.
BEGIN;

CREATE TABLE kyc_verification_cases (
  id text PRIMARY KEY, user_id text NOT NULL, business_id text,
  subscriber_type text NOT NULL, state text NOT NULL DEFAULT 'not_started',
  current_verification_state text NOT NULL DEFAULT 'not_started'
    CHECK (current_verification_state IN ('not_started','in_progress','pending_review','verified','rejected','exception_review','reevaluation_required')),
  current_verification_reason text,
  current_verification_updated_at timestamptz NOT NULL DEFAULT now(),
  current_decision_id text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE kyc_consents (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES kyc_verification_cases(id),
  user_id text NOT NULL, business_id text, provider text NOT NULL, purpose text NOT NULL,
  version text NOT NULL, granted_at timestamptz NOT NULL, expires_at timestamptz,
  withdrawn_at timestamptz, evidence_ref text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE kyc_provider_attempts (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES kyc_verification_cases(id),
  user_id text NOT NULL, business_id text,
  provider text NOT NULL, check_type text NOT NULL, outcome text NOT NULL,
  external_reference text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE kyc_evidence (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES kyc_verification_cases(id),
  user_id text NOT NULL, business_id text, provider text NOT NULL, evidence_type text NOT NULL,
  evidence_hash text NOT NULL, expires_at timestamptz, retention_deadline timestamptz,
  retention_hold boolean NOT NULL DEFAULT false, invalidated_at timestamptz, invalidation_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE kyc_decisions (
  id text PRIMARY KEY, case_id text NOT NULL REFERENCES kyc_verification_cases(id),
  user_id text NOT NULL, business_id text, decision text NOT NULL,
  reason_code text NOT NULL, supersedes_id text REFERENCES kyc_decisions(id),
  actor_type text NOT NULL DEFAULT 'HUMAN', actor_id text NOT NULL DEFAULT 'fixture',
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE kyc_provider_events (
  id text PRIMARY KEY, provider text NOT NULL, external_event_id text NOT NULL,
  case_id text REFERENCES kyc_verification_cases(id), user_id text NOT NULL, business_id text,
  event_hash text NOT NULL,
  outcome text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, external_event_id)
);

CREATE INDEX kyc_cases_business_idx ON kyc_verification_cases (business_id, state);
CREATE INDEX kyc_cases_current_verification_idx ON kyc_verification_cases (business_id, current_verification_state);
CREATE INDEX kyc_consents_case_idx ON kyc_consents (case_id, expires_at);
CREATE INDEX kyc_attempts_case_idx ON kyc_provider_attempts (case_id, created_at);
CREATE INDEX kyc_evidence_case_idx ON kyc_evidence (case_id, expires_at);
CREATE INDEX kyc_decisions_case_idx ON kyc_decisions (case_id, created_at);
CREATE UNIQUE INDEX kyc_decisions_one_current_idx ON kyc_decisions (case_id) WHERE is_current;

-- The disposable harness must set these transaction-local values only after trusted authorization.
ALTER TABLE kyc_verification_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_provider_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_provider_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_verification_cases FORCE ROW LEVEL SECURITY;
ALTER TABLE kyc_consents FORCE ROW LEVEL SECURITY;
ALTER TABLE kyc_provider_attempts FORCE ROW LEVEL SECURITY;
ALTER TABLE kyc_evidence FORCE ROW LEVEL SECURITY;
ALTER TABLE kyc_decisions FORCE ROW LEVEL SECURITY;
ALTER TABLE kyc_provider_events FORCE ROW LEVEL SECURITY;

-- Policies are intentionally explicit and fail closed when context is absent.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['kyc_verification_cases','kyc_consents','kyc_provider_attempts','kyc_evidence','kyc_decisions','kyc_provider_events'] LOOP
    EXECUTE format('CREATE POLICY %I_read ON %I USING (user_id = current_setting(''app.kyc_user_id'', true) AND (business_id IS NULL OR business_id = NULLIF(current_setting(''app.business_id'', true), '''')))', t, t);
    EXECUTE format('CREATE POLICY %I_insert ON %I FOR INSERT WITH CHECK (user_id = current_setting(''app.kyc_user_id'', true) AND (business_id IS NULL OR business_id = NULLIF(current_setting(''app.business_id'', true), '''')))', t, t);
  END LOOP;
  EXECUTE 'CREATE POLICY kyc_consents_update ON kyc_consents FOR UPDATE USING (user_id = current_setting(''app.kyc_user_id'', true) AND (business_id IS NULL OR business_id = NULLIF(current_setting(''app.business_id'', true), ''''))) WITH CHECK (user_id = current_setting(''app.kyc_user_id'', true) AND (business_id IS NULL OR business_id = NULLIF(current_setting(''app.business_id'', true), '''')))';
  EXECUTE 'CREATE POLICY kyc_cases_update ON kyc_verification_cases FOR UPDATE USING (user_id = current_setting(''app.kyc_user_id'', true) AND (business_id IS NULL OR business_id = NULLIF(current_setting(''app.business_id'', true), ''''))) WITH CHECK (user_id = current_setting(''app.kyc_user_id'', true) AND (business_id IS NULL OR business_id = NULLIF(current_setting(''app.business_id'', true), '''')))';
END $$;

CREATE OR REPLACE FUNCTION kyc_block_decision_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'KYC decisions are append-only' USING ERRCODE = '42501'; END; $$;
CREATE TRIGGER kyc_decisions_no_update BEFORE UPDATE OR DELETE ON kyc_decisions FOR EACH ROW EXECUTE FUNCTION kyc_block_decision_mutation();

COMMIT;
