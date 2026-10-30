BEGIN;

CREATE TABLE IF NOT EXISTS eazinvoice_company_provisionings (
  provisioning_id text PRIMARY KEY,
  idempotency_key text NOT NULL UNIQUE,
  request_fingerprint text NOT NULL,
  owner_user_id text NOT NULL,
  registration_category text NOT NULL,
  subscription_tier text NOT NULL,
  state text NOT NULL DEFAULT 'requested',
  business_id text UNIQUE,
  failure_code text,
  failure_detail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  CONSTRAINT eazinvoice_company_provisionings_state_chk CHECK (state IN ('requested', 'identity_verified', 'provisioning', 'initialized', 'ready', 'active', 'failed', 'suspended', 'archived')),
  CONSTRAINT eazinvoice_company_provisionings_category_chk CHECK (registration_category IN ('individual', 'company', 'group')),
  CONSTRAINT eazinvoice_company_provisionings_business_fk FOREIGN KEY (business_id) REFERENCES eazinvoice_businesses(id)
);

CREATE INDEX IF NOT EXISTS eazinvoice_company_provisionings_owner_idx
  ON eazinvoice_company_provisionings (owner_user_id);

CREATE INDEX IF NOT EXISTS eazinvoice_company_provisionings_state_idx
  ON eazinvoice_company_provisionings (state);

INSERT INTO eazinvoice_migrations (migration_name)
VALUES ('026_company_provisioning')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
