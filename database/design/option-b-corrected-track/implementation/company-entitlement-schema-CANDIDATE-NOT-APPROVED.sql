-- EAZINVOICE CANDIDATE ONLY. Depends on canonical company schema and authoritative billing identity.
CREATE TABLE eazinvoice_company_entitlements (
  company_id text PRIMARY KEY, business_id text NOT NULL, subscription_id text NOT NULL, plan text NOT NULL CHECK (plan IN ('free','standard','pro','business')),
  additional_member_limit integer NOT NULL CHECK ((plan IN ('free','standard') AND additional_member_limit = 0) OR (plan = 'pro' AND additional_member_limit = 2) OR (plan = 'business' AND additional_member_limit = 4)),
  entitlement_status text NOT NULL DEFAULT 'active' CHECK (entitlement_status IN ('active','paused','expired')), updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, business_id) REFERENCES eazinvoice_companies(id, business_id)
);
CREATE OR REPLACE FUNCTION eazinvoice_block_entitlement_plan_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id OR NEW.business_id IS DISTINCT FROM OLD.business_id OR NEW.subscription_id IS DISTINCT FROM OLD.subscription_id THEN RAISE EXCEPTION 'Entitlement identity is immutable' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER entitlement_identity_immutable BEFORE UPDATE ON eazinvoice_company_entitlements FOR EACH ROW EXECUTE FUNCTION eazinvoice_block_entitlement_plan_mutation();
