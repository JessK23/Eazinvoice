-- EAZINVOICE DESIGN ARTIFACT ONLY
-- NOT AN EXECUTABLE MIGRATION.
-- Do not add this file to a migration manifest or discovery path.
-- No migration number is assigned.
-- Transaction contract: future runner-managed transaction; this artifact
-- intentionally contains no BEGIN, COMMIT or ROLLBACK statements.
-- Names and existing-column compatibility require separate approval.

-- Canonical parent/child identity:
-- eazinvoice_businesses.id is business_id; company_id is independently generated.
CREATE TABLE eazinvoice_companies (
  id text PRIMARY KEY,
  business_id text NOT NULL,
  created_by_user_id text NOT NULL,
  registration_category text NOT NULL,
  is_main boolean NOT NULL DEFAULT false,
  legal_name text NOT NULL,
  display_name text,
  lifecycle_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT eazinvoice_companies_business_fk
    FOREIGN KEY (business_id) REFERENCES eazinvoice_businesses(id),
  CONSTRAINT eazinvoice_companies_creator_fk
    FOREIGN KEY (created_by_user_id) REFERENCES eazinvoice_users(id),
  CONSTRAINT eazinvoice_companies_status_ck
    CHECK (lifecycle_status IN ('pending', 'active', 'suspended', 'closed')),
  CONSTRAINT eazinvoice_companies_registration_ck
    CHECK (registration_category <> ''),
  CONSTRAINT eazinvoice_companies_business_id_pair_uq
    UNIQUE (business_id, id)
);

CREATE TABLE eazinvoice_business_memberships (
  business_id text NOT NULL,
  user_id text NOT NULL,
  business_role text NOT NULL,
  membership_status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, user_id),
  FOREIGN KEY (business_id) REFERENCES eazinvoice_businesses(id),
  FOREIGN KEY (user_id) REFERENCES eazinvoice_users(id)
);

CREATE TABLE eazinvoice_company_memberships (
  company_id text NOT NULL,
  business_id text NOT NULL,
  user_id text NOT NULL,
  company_role text NOT NULL,
  membership_status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  suspended_at timestamptz,
  PRIMARY KEY (company_id, user_id),
  FOREIGN KEY (company_id, business_id)
    REFERENCES eazinvoice_companies(id, business_id),
  FOREIGN KEY (business_id, user_id)
    REFERENCES eazinvoice_business_memberships(business_id, user_id)
);

CREATE UNIQUE INDEX eazinvoice_companies_one_main_idx
  ON eazinvoice_companies (business_id)
  WHERE is_main AND lifecycle_status <> 'closed';

-- Deliberately absent:
-- * company_id = business_id constraints;
-- * ownership-transfer behavior;
-- * account termination or email reuse behavior;
-- * subscription downgrade behavior;
-- * financial-table backfills;
-- * RLS, capabilities, KYC migration and accounting foreign keys.
