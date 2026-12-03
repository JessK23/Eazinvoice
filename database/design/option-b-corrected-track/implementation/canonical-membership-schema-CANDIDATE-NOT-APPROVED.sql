-- EAZINVOICE CANDIDATE ONLY. Depends on canonical-company-schema and baseline businesses/users.
CREATE TABLE eazinvoice_business_memberships (
  business_id text NOT NULL REFERENCES eazinvoice_businesses(id), user_id text NOT NULL REFERENCES eazinvoice_users(id),
  business_role text NOT NULL, membership_status text NOT NULL DEFAULT 'active' CHECK (membership_status IN ('pending','active','suspended','revoked')),
  invited_by_user_id text REFERENCES eazinvoice_users(id), created_at timestamptz NOT NULL DEFAULT now(), activated_at timestamptz, suspended_at timestamptz, revoked_at timestamptz,
  PRIMARY KEY (business_id, user_id)
);
CREATE TABLE eazinvoice_company_memberships (
  company_id text NOT NULL, business_id text NOT NULL, user_id text NOT NULL, company_role text NOT NULL, permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  membership_status text NOT NULL DEFAULT 'pending' CHECK (membership_status IN ('pending','active','suspended','revoked')),
  invited_by_user_id text REFERENCES eazinvoice_users(id), created_at timestamptz NOT NULL DEFAULT now(), activated_at timestamptz, suspended_at timestamptz, revoked_at timestamptz,
  authorization_version bigint NOT NULL DEFAULT 1, PRIMARY KEY (company_id, user_id),
  FOREIGN KEY (company_id, business_id) REFERENCES eazinvoice_companies(id, business_id),
  FOREIGN KEY (business_id, user_id) REFERENCES eazinvoice_business_memberships(business_id, user_id)
);
CREATE INDEX company_membership_user_idx ON eazinvoice_company_memberships (business_id, user_id, membership_status);
CREATE OR REPLACE FUNCTION eazinvoice_validate_membership_transition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.membership_status = 'revoked' AND NEW.membership_status <> 'revoked' THEN RAISE EXCEPTION 'Revoked membership cannot be restored' USING ERRCODE = '42501'; END IF;
  IF NEW.company_id IS DISTINCT FROM OLD.company_id OR NEW.business_id IS DISTINCT FROM OLD.business_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Membership ownership is immutable' USING ERRCODE = '42501'; END IF;
  IF NEW.membership_status IS DISTINCT FROM OLD.membership_status THEN NEW.authorization_version := OLD.authorization_version + 1; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER company_membership_transition BEFORE UPDATE ON eazinvoice_company_memberships FOR EACH ROW EXECUTE FUNCTION eazinvoice_validate_membership_transition();
