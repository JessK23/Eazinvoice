-- EAZINVOICE CANDIDATE ONLY. Issuance remains outside ordinary runtime roles.
CREATE TABLE IF NOT EXISTS eazinvoice_trusted_capabilities (
  id text PRIMARY KEY, user_id text NOT NULL, business_id text NOT NULL, company_id text,
  operation text NOT NULL, resource_scope text NOT NULL, audience text NOT NULL, purpose text NOT NULL,
  authorization_version bigint NOT NULL, issued_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  nonce text NOT NULL, proof bytea NOT NULL, credential_hash bytea NOT NULL, issuer_ref text NOT NULL, replay_policy text NOT NULL CHECK (replay_policy IN ('reusable_read','single_use_mutation','specialized_single_use')),
  request_digest bytea, consumed_at timestamptz, revoked_at timestamptz,
  UNIQUE(nonce), CHECK(expires_at > issued_at), CHECK((replay_policy='reusable_read' AND consumed_at IS NULL) OR replay_policy <> 'reusable_read')
);
CREATE TABLE IF NOT EXISTS eazinvoice_capability_revocations (
  capability_id text PRIMARY KEY REFERENCES eazinvoice_trusted_capabilities(id), reason text NOT NULL, revoked_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON eazinvoice_trusted_capabilities, eazinvoice_capability_revocations FROM PUBLIC;
CREATE OR REPLACE FUNCTION eazinvoice_issue_capability(p_id text,p_user_id text,p_business_id text,p_company_id text,p_operation text,p_resource_scope text,p_audience text,p_purpose text,p_authorization_version bigint,p_issued_at timestamptz,p_expires_at timestamptz,p_nonce text,p_credential_hash bytea,p_issuer_ref text,p_replay_policy text,p_request_digest bytea) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  IF p_id IS NULL OR p_user_id IS NULL OR p_business_id IS NULL OR p_operation IS NULL OR p_resource_scope IS NULL OR p_audience IS NULL OR p_purpose IS NULL OR p_nonce IS NULL OR p_credential_hash IS NULL OR octet_length(p_credential_hash) <> 32 OR p_issuer_ref IS NULL OR p_replay_policy NOT IN ('reusable_read','single_use_mutation','specialized_single_use') OR (p_replay_policy <> 'reusable_read' AND p_request_digest IS NULL) OR p_expires_at <= p_issued_at OR p_expires_at > clock_timestamp() + interval '5 minutes' THEN RAISE EXCEPTION 'Invalid capability issuance'; END IF;
  INSERT INTO eazinvoice_trusted_capabilities(id,user_id,business_id,company_id,operation,resource_scope,audience,purpose,authorization_version,issued_at,expires_at,nonce,proof,credential_hash,issuer_ref,replay_policy,request_digest) VALUES(p_id,p_user_id,p_business_id,p_company_id,p_operation,p_resource_scope,p_audience,p_purpose,p_authorization_version,p_issued_at,p_expires_at,p_nonce,decode('00','hex'),p_credential_hash,p_issuer_ref,p_replay_policy,p_request_digest);
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_validate_capability(p_id text,p_credential text,p_user_id text,p_business_id text,p_company_id text,p_operation text,p_resource_scope text,p_audience text,p_purpose text,p_authorization_version bigint,p_nonce text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
  SELECT EXISTS (SELECT 1 FROM eazinvoice_trusted_capabilities c
    WHERE c.id=p_id AND c.credential_hash=public.digest(convert_to(p_credential,'UTF8'),'sha256') AND c.user_id=p_user_id AND c.business_id=p_business_id AND c.company_id IS NOT DISTINCT FROM p_company_id
      AND c.operation=p_operation AND c.resource_scope=p_resource_scope AND c.audience=p_audience AND c.purpose=p_purpose AND c.authorization_version=p_authorization_version
      AND c.nonce=p_nonce AND c.revoked_at IS NULL AND c.expires_at > clock_timestamp()
      AND NOT EXISTS (SELECT 1 FROM eazinvoice_capability_revocations r WHERE r.capability_id=c.id));
$$;
CREATE OR REPLACE FUNCTION eazinvoice_consume_mutation_capability(p_id text,p_credential text,p_user_id text,p_business_id text,p_company_id text,p_operation text,p_resource_scope text,p_audience text,p_purpose text,p_authorization_version bigint,p_nonce text,p_request_digest bytea) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
  UPDATE eazinvoice_trusted_capabilities SET consumed_at=clock_timestamp()
   WHERE id=p_id AND credential_hash=public.digest(convert_to(p_credential,'UTF8'),'sha256') AND user_id=p_user_id AND business_id=p_business_id AND company_id IS NOT DISTINCT FROM p_company_id
     AND operation=p_operation AND resource_scope=p_resource_scope AND audience=p_audience AND purpose=p_purpose AND authorization_version=p_authorization_version AND nonce=p_nonce
     AND replay_policy IN ('single_use_mutation','specialized_single_use') AND request_digest=p_request_digest AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > clock_timestamp()
     AND NOT EXISTS (SELECT 1 FROM eazinvoice_capability_revocations r WHERE r.capability_id=eazinvoice_trusted_capabilities.id)
  RETURNING true;
$$;
REVOKE ALL ON FUNCTION eazinvoice_issue_capability(text,text,text,text,text,text,text,text,bigint,timestamptz,timestamptz,text,bytea,text,text,bytea) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_validate_capability(text,text,text,text,text,text,text,text,text,bigint,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_consume_mutation_capability(text,text,text,text,text,text,text,text,text,bigint,text,bytea) FROM PUBLIC;
