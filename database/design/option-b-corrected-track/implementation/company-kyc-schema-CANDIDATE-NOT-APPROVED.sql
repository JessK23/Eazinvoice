-- EAZINVOICE CANDIDATE ONLY. Company KYC is not inherited from user or sibling companies.
CREATE TABLE IF NOT EXISTS eazinvoice_company_kyc_profiles (
  id text PRIMARY KEY, company_id text NOT NULL, business_id text NOT NULL,
  effective_status text NOT NULL DEFAULT 'unverified' CHECK (effective_status IN ('unverified','pending','verified','rejected','expired','needs_correction')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, business_id) REFERENCES eazinvoice_companies(id, business_id), UNIQUE(company_id, business_id)
);
CREATE TABLE IF NOT EXISTS eazinvoice_company_kyc_submissions (
  id text PRIMARY KEY, profile_id text NOT NULL, company_id text NOT NULL, business_id text NOT NULL,
  version integer NOT NULL CHECK (version > 0), status text NOT NULL CHECK (status IN ('draft','submitted','under_review','approved','rejected','needs_correction','superseded')),
  idempotency_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), finalized_at timestamptz,
  FOREIGN KEY (profile_id, company_id, business_id) REFERENCES eazinvoice_company_kyc_profiles(id, company_id, business_id),
  UNIQUE(company_id, idempotency_key), UNIQUE(company_id, version), UNIQUE(id, company_id, business_id)
);
CREATE TABLE IF NOT EXISTS eazinvoice_company_kyc_decisions (
  id text PRIMARY KEY, submission_id text NOT NULL, company_id text NOT NULL, business_id text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved','rejected','needs_correction','invalidated')), decision_reason text, authority_ref text NOT NULL,
  provider_event_id text, created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (submission_id, company_id, business_id) REFERENCES eazinvoice_company_kyc_submissions(id, company_id, business_id),
  UNIQUE(company_id, provider_event_id)
);
