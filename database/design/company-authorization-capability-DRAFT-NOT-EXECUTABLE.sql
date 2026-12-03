-- EAZINVOICE DESIGN ARTIFACT ONLY
-- NOT AN EXECUTABLE MIGRATION. Not in database/migrations or any manifest.
-- No capability issuance, RLS activation, role change or grant is authorized.
-- Transaction contract: future runner-managed transaction; no internal BEGIN/COMMIT.
CREATE TABLE eazinvoice_company_authorization_versions (
  company_id text NOT NULL, business_id text NOT NULL,
  authorization_version bigint NOT NULL DEFAULT 1, revoked_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (company_id),
  FOREIGN KEY (company_id, business_id) REFERENCES eazinvoice_companies(id, business_id)
);
CREATE TABLE eazinvoice_company_capability_revocations (
  capability_id text PRIMARY KEY, nonce text NOT NULL UNIQUE, user_id text NOT NULL,
  business_id text NOT NULL, company_id text NOT NULL,
  revoked_at timestamptz NOT NULL DEFAULT now(), reason text NOT NULL,
  FOREIGN KEY (company_id, business_id) REFERENCES eazinvoice_companies(id, business_id)
);
-- Future validation must independently verify user, business, company, membership,
-- authorization version, expiry, audience, purpose and operation scope.
-- Raw app.business_id/app.company_id values are not authorization proof.
-- Parent membership alone does not authorize company accounting.
