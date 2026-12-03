-- EAZINVOICE CANDIDATE ONLY. NOT APPROVED, NOT EXECUTABLE, NOT IN A MANIFEST.
-- Depends on baseline eazinvoice_businesses(id), eazinvoice_users(id).
CREATE TABLE eazinvoice_companies (
  id text PRIMARY KEY,
  business_id text NOT NULL,
  created_by_user_id text NOT NULL,
  registration_category text NOT NULL CHECK (registration_category <> ''),
  is_main boolean NOT NULL DEFAULT false,
  legal_name text NOT NULL CHECK (legal_name <> ''),
  display_name text,
  lifecycle_status text NOT NULL DEFAULT 'pending' CHECK (lifecycle_status IN ('pending','active','suspended','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT company_business_fk FOREIGN KEY (business_id) REFERENCES eazinvoice_businesses(id),
  CONSTRAINT company_creator_fk FOREIGN KEY (created_by_user_id) REFERENCES eazinvoice_users(id),
  CONSTRAINT company_parent_pair_uq UNIQUE (id, business_id)
);
CREATE UNIQUE INDEX company_one_open_main_uq ON eazinvoice_companies (business_id) WHERE is_main AND lifecycle_status <> 'closed';
CREATE INDEX company_business_idx ON eazinvoice_companies (business_id, lifecycle_status);
CREATE OR REPLACE FUNCTION eazinvoice_block_company_identity_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.business_id IS DISTINCT FROM OLD.business_id THEN RAISE EXCEPTION 'Company identity and parent are immutable' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER company_identity_immutable BEFORE UPDATE ON eazinvoice_companies FOR EACH ROW EXECUTE FUNCTION eazinvoice_block_company_identity_change();
