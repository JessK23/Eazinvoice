-- EAZINVOICE CANDIDATE ONLY. Context is transaction-bound and never caller-selected.
CREATE TABLE IF NOT EXISTS eazinvoice_transaction_authorization_context (
  context_id text PRIMARY KEY, capability_id text NOT NULL, user_id text NOT NULL, business_id text NOT NULL, company_id text,
  operation text NOT NULL, resource_scope text NOT NULL, audience text NOT NULL, purpose text NOT NULL,
  authorization_version bigint NOT NULL, backend_pid integer NOT NULL, transaction_id bigint NOT NULL,
  established_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- One effective scope per ordinary transaction; inter-company workflows need
  -- a separately approved protected interface.
  UNIQUE(backend_pid, transaction_id)
);

CREATE OR REPLACE FUNCTION eazinvoice_establish_transaction_context(p_context_id text,p_capability_id text,p_credential text,p_user_id text,p_business_id text,p_company_id text,p_operation text,p_resource_scope text,p_audience text,p_purpose text,p_authorization_version bigint,p_nonce text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE ok boolean; c record;
BEGIN
  SELECT eazinvoice_validate_capability(p_capability_id,p_credential,p_user_id,p_business_id,p_company_id,p_operation,p_resource_scope,p_audience,p_purpose,p_authorization_version,p_nonce) INTO ok;
  IF NOT ok THEN RETURN false; END IF;
  SELECT user_id,business_id,company_id,operation,resource_scope,audience,purpose,authorization_version INTO c FROM eazinvoice_trusted_capabilities WHERE id=p_capability_id FOR SHARE;
  IF NOT FOUND OR c.user_id<>p_user_id OR c.business_id<>p_business_id OR c.company_id IS DISTINCT FROM p_company_id OR c.operation<>p_operation OR c.resource_scope<>p_resource_scope THEN RETURN false; END IF;
  INSERT INTO eazinvoice_transaction_authorization_context VALUES(p_context_id,p_capability_id,c.user_id,c.business_id,c.company_id,c.operation,c.resource_scope,c.audience,c.purpose,c.authorization_version,pg_backend_pid(),txid_current(),clock_timestamp());
  RETURN true;
END; $$;

CREATE OR REPLACE FUNCTION eazinvoice_current_user_authorized(p_user_id text,p_operation text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT EXISTS(SELECT 1 FROM eazinvoice_transaction_authorization_context c WHERE c.user_id=p_user_id AND c.operation=p_operation AND c.backend_pid=pg_backend_pid() AND c.transaction_id=txid_current());
$$;
CREATE OR REPLACE FUNCTION eazinvoice_current_parent_authorized(p_business_id text,p_operation text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT EXISTS(SELECT 1 FROM eazinvoice_transaction_authorization_context c WHERE c.business_id=p_business_id AND c.company_id IS NULL AND c.operation=p_operation AND c.backend_pid=pg_backend_pid() AND c.transaction_id=txid_current());
$$;
CREATE OR REPLACE FUNCTION eazinvoice_current_company_authorized(p_company_id text,p_business_id text,p_operation text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT EXISTS(SELECT 1 FROM eazinvoice_transaction_authorization_context c WHERE c.company_id=p_company_id AND c.business_id=p_business_id AND c.operation=p_operation AND c.backend_pid=pg_backend_pid() AND c.transaction_id=txid_current());
$$;
REVOKE ALL ON eazinvoice_transaction_authorization_context FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_establish_transaction_context(text,text,text,text,text,text,text,text,text,text,bigint,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_current_user_authorized(text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_current_parent_authorized(text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_current_company_authorized(text,text,text) FROM PUBLIC;

-- Representative candidate policies for R3 KYC resources. Full table coverage is R4.3.2.
ALTER TABLE IF EXISTS eazinvoice_company_kyc_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS eazinvoice_company_kyc_profiles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS company_kyc_context_select ON eazinvoice_company_kyc_profiles;
CREATE POLICY company_kyc_context_select ON eazinvoice_company_kyc_profiles FOR SELECT USING (eazinvoice_current_company_authorized(company_id,business_id,'read-company-kyc'));
ALTER TABLE IF EXISTS eazinvoice_user_kyc_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS eazinvoice_user_kyc_profiles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_kyc_context_select ON eazinvoice_user_kyc_profiles;
CREATE POLICY user_kyc_context_select ON eazinvoice_user_kyc_profiles FOR SELECT USING (eazinvoice_current_user_authorized(user_id,'read-user-kyc'));
