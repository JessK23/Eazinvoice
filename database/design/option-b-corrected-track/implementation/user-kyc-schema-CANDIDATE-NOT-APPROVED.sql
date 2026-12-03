-- EAZINVOICE CANDIDATE ONLY. User KYC is independent of company context.
CREATE TABLE IF NOT EXISTS eazinvoice_user_kyc_profiles (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES eazinvoice_users(id),
  effective_status text NOT NULL DEFAULT 'unverified' CHECK (effective_status IN ('unverified','pending','verified','rejected','expired','needs_correction')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);
CREATE TABLE IF NOT EXISTS eazinvoice_user_kyc_submissions (
  id text PRIMARY KEY, profile_id text NOT NULL REFERENCES eazinvoice_user_kyc_profiles(id), user_id text NOT NULL REFERENCES eazinvoice_users(id),
  version integer NOT NULL CHECK (version > 0), status text NOT NULL CHECK (status IN ('draft','submitted','under_review','approved','rejected','needs_correction','superseded')),
  idempotency_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), finalized_at timestamptz,
  UNIQUE(user_id, idempotency_key), UNIQUE(user_id, version), UNIQUE(id, user_id)
);
CREATE TABLE IF NOT EXISTS eazinvoice_user_kyc_decisions (
  id text PRIMARY KEY, submission_id text NOT NULL, user_id text NOT NULL, decision text NOT NULL CHECK (decision IN ('approved','rejected','needs_correction','invalidated')),
  decision_reason text, authority_ref text NOT NULL, provider_event_id text, created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (submission_id, user_id) REFERENCES eazinvoice_user_kyc_submissions(id, user_id), UNIQUE(user_id, provider_event_id)
);
