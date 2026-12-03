BEGIN;

-- Candidate only. This migration is intentionally outside the authoritative
-- manifest and must not be executed until independently reviewed.
ALTER TABLE IF EXISTS public.kyc_decisions
  ADD COLUMN IF NOT EXISTS verification_method text,
  ADD COLUMN IF NOT EXISTS trusted_source text,
  ADD COLUMN IF NOT EXISTS reviewer_user_id text,
  ADD COLUMN IF NOT EXISTS provider_identity text,
  ADD COLUMN IF NOT EXISTS evidence_reference text,
  ADD COLUMN IF NOT EXISTS consent_reference text,
  ADD COLUMN IF NOT EXISTS decision_reason text,
  ADD COLUMN IF NOT EXISTS decided_at timestamptz;

DROP INDEX IF EXISTS public.kyc_decisions_one_current_idx;

CREATE TABLE IF NOT EXISTS public.kyc_effective_decisions (
  case_id text PRIMARY KEY REFERENCES public.kyc_verification_cases(id),
  decision_id text NOT NULL UNIQUE REFERENCES public.kyc_decisions(id),
  business_id text,
  user_id text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF to_regclass('public.kyc_decisions') IS NOT NULL THEN
    ALTER TABLE public.kyc_decisions
      ADD CONSTRAINT kyc_decisions_method_check
      CHECK (verification_method IS NULL OR verification_method IN ('manual_review', 'online_provider'));
    ALTER TABLE public.kyc_decisions
      ADD CONSTRAINT kyc_decisions_source_check
      CHECK (trusted_source IS NULL OR trusted_source IN ('manual_reviewer', 'online_provider'));
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- The role must exist before CREATE POLICY names it below. The acceptance
-- runner pre-provisions this exact disposable role and rejects reuse.
DO $$
DECLARE authority_valid boolean;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_kyc_authority') THEN
    SELECT NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole
      AND NOT rolcanlogin AND NOT rolinherit AND NOT rolreplication
      INTO authority_valid
      FROM pg_roles WHERE rolname = 'eazinvoice_kyc_authority';
    IF NOT authority_valid THEN
      RAISE EXCEPTION 'KYC authority role has unsafe attributes' USING ERRCODE = '42501';
    END IF;
  ELSE
    CREATE ROLE eazinvoice_kyc_authority NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
  END IF;
END $$;

-- FORCE RLS applies to table owners as well. The function owner therefore
-- receives an explicit, table-local policy; the login writer still has no
-- table privileges and can reach these rows only through the function.
ALTER TABLE public.kyc_verification_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kyc_verification_cases FORCE ROW LEVEL SECURITY;
ALTER TABLE public.kyc_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kyc_decisions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.kyc_effective_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kyc_effective_decisions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS kyc_authority_cases ON public.kyc_verification_cases;
CREATE POLICY kyc_authority_cases ON public.kyc_verification_cases
  FOR SELECT TO eazinvoice_kyc_authority
  USING (current_user = 'eazinvoice_kyc_authority');

DROP POLICY IF EXISTS kyc_authority_decisions ON public.kyc_decisions;
CREATE POLICY kyc_authority_decisions ON public.kyc_decisions
  FOR ALL TO eazinvoice_kyc_authority
  USING (current_user = 'eazinvoice_kyc_authority')
  WITH CHECK (current_user = 'eazinvoice_kyc_authority');

DROP POLICY IF EXISTS kyc_authority_effective_decisions ON public.kyc_effective_decisions;
CREATE POLICY kyc_authority_effective_decisions ON public.kyc_effective_decisions
  FOR ALL TO eazinvoice_kyc_authority
  USING (current_user = 'eazinvoice_kyc_authority')
  WITH CHECK (current_user = 'eazinvoice_kyc_authority');

-- Runtime tenant roles must not write authoritative decisions. A separately
-- provisioned trusted writer must be granted narrowly after acceptance.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_tenant_runtime') THEN
    REVOKE INSERT, UPDATE, DELETE ON public.kyc_decisions FROM eazinvoice_tenant_runtime;
    REVOKE INSERT, UPDATE, DELETE ON public.kyc_effective_decisions FROM eazinvoice_tenant_runtime;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_kyc_writer') THEN
    CREATE ROLE eazinvoice_kyc_writer LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION CONNECTION LIMIT 2;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_kyc_authority') THEN
    CREATE ROLE eazinvoice_kyc_authority NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
  END IF;
END $$;

REVOKE ALL ON public.kyc_decisions, public.kyc_effective_decisions, public.kyc_verification_cases FROM eazinvoice_kyc_writer;
GRANT SELECT ON public.kyc_verification_cases TO eazinvoice_kyc_authority;
GRANT SELECT, INSERT, UPDATE ON public.kyc_decisions, public.kyc_effective_decisions TO eazinvoice_kyc_authority;
CREATE OR REPLACE FUNCTION public.eazinvoice_commit_kyc_decision(
  p_decision_id text, p_case_id text, p_business_id text, p_subject_user_id text,
  p_decision text, p_reason text, p_supersedes_id text, p_verification_method text,
  p_trusted_source text, p_reviewer_user_id text, p_provider_identity text,
  p_evidence_reference text, p_consent_reference text, p_decided_at timestamptz,
  OUT result_id text, OUT idempotent boolean
)
RETURNS record
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = on
AS $$
DECLARE existing public.kyc_decisions%ROWTYPE;
BEGIN
  IF current_user <> 'eazinvoice_kyc_authority' THEN RAISE EXCEPTION 'KYC authority function owner required' USING ERRCODE = '42501'; END IF;
  IF p_decision NOT IN ('approved','rejected','revoked') THEN RAISE EXCEPTION 'Unsupported KYC decision' USING ERRCODE = '22023'; END IF;
  IF p_verification_method NOT IN ('manual_review','online_provider') THEN RAISE EXCEPTION 'Unsupported KYC verification method' USING ERRCODE = '22023'; END IF;
  IF p_verification_method = 'online_provider' AND (p_evidence_reference IS NULL OR p_consent_reference IS NULL) THEN RAISE EXCEPTION 'Provider evidence and consent are required' USING ERRCODE = '23514'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_business_id, 0));
  -- The advisory transaction lock above serializes decisions per company.
  -- This function never mutates the verification case, so a plain SELECT
  -- avoids granting UPDATE merely to acquire a row lock.
  PERFORM 1 FROM public.kyc_verification_cases c WHERE c.id = p_case_id AND c.business_id = p_business_id AND c.user_id = p_subject_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'KYC case/company/subject mismatch' USING ERRCODE = '42501'; END IF;
  SELECT * INTO existing FROM public.kyc_decisions WHERE id = p_decision_id;
  IF FOUND THEN
    IF existing.business_id <> p_business_id OR existing.decision <> p_decision OR existing.reason_code <> p_reason THEN RAISE EXCEPTION 'Conflicting duplicate KYC decision' USING ERRCODE = '23505'; END IF;
    result_id := existing.id; idempotent := true; RETURN;
  END IF;
  INSERT INTO public.kyc_decisions (id, case_id, user_id, business_id, decision, reason_code, supersedes_id, actor_type, actor_id, is_current, verification_method, trusted_source, reviewer_user_id, provider_identity, evidence_reference, consent_reference, decision_reason, decided_at)
  VALUES (p_decision_id, p_case_id, p_subject_user_id, p_business_id, p_decision, p_reason, p_supersedes_id, CASE WHEN p_reviewer_user_id IS NULL THEN 'AUTOMATED_SERVICE' ELSE 'HUMAN' END, coalesce(p_reviewer_user_id, p_provider_identity), false, p_verification_method, p_trusted_source, p_reviewer_user_id, p_provider_identity, p_evidence_reference, p_consent_reference, p_reason, p_decided_at);
  INSERT INTO public.kyc_effective_decisions (case_id, decision_id, business_id, user_id, updated_at)
  VALUES (p_case_id, p_decision_id, p_business_id, p_subject_user_id, p_decided_at)
  ON CONFLICT (case_id) DO UPDATE SET decision_id = EXCLUDED.decision_id, updated_at = EXCLUDED.updated_at;
  result_id := p_decision_id; idempotent := false;
END;
$$;

REVOKE ALL ON FUNCTION public.eazinvoice_commit_kyc_decision(text,text,text,text,text,text,text,text,text,text,text,text,text,timestamptz) FROM PUBLIC;
ALTER FUNCTION public.eazinvoice_commit_kyc_decision(text,text,text,text,text,text,text,text,text,text,text,text,text,timestamptz) OWNER TO eazinvoice_kyc_authority;
GRANT EXECUTE ON FUNCTION public.eazinvoice_commit_kyc_decision(text,text,text,text,text,text,text,text,text,text,text,text,text,timestamptz) TO eazinvoice_kyc_writer;
GRANT USAGE ON SCHEMA public TO eazinvoice_kyc_authority;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('052_trusted_kyc_decision_authority_candidate')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
