-- NOT EXECUTED. Requires separate local sandbox approval and privilege review.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_bootstrap_owner') THEN
    CREATE ROLE eazinvoice_bootstrap_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_provisioner') THEN
    CREATE ROLE eazinvoice_provisioner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 1;
  END IF;
END $$;

-- Defense in depth: the bootstrap identities must never create objects in public.
REVOKE CREATE ON SCHEMA public FROM eazinvoice_bootstrap_owner, eazinvoice_provisioner;
GRANT USAGE ON SCHEMA public TO eazinvoice_bootstrap_owner;

ALTER TABLE eazinvoice_company_provisionings ENABLE ROW LEVEL SECURITY;
ALTER TABLE eazinvoice_company_provisionings FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eazinvoice_company_provisioning_bootstrap ON eazinvoice_company_provisionings;
CREATE POLICY eazinvoice_company_provisioning_bootstrap ON eazinvoice_company_provisionings
  USING (session_user = 'eazinvoice_provisioner' AND current_user = 'eazinvoice_bootstrap_owner')
  WITH CHECK (session_user = 'eazinvoice_provisioner' AND current_user = 'eazinvoice_bootstrap_owner');

DROP POLICY IF EXISTS eazinvoice_business_bootstrap ON eazinvoice_businesses;
CREATE POLICY eazinvoice_business_bootstrap ON eazinvoice_businesses
  USING (
    eazinvoice_rls_bypass()
    OR id = eazinvoice_current_business_id()
    OR (session_user = 'eazinvoice_provisioner' AND current_user = 'eazinvoice_bootstrap_owner' AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1')
  )
  WITH CHECK (
    eazinvoice_rls_bypass()
    OR id = eazinvoice_current_business_id()
    OR (session_user = 'eazinvoice_provisioner' AND current_user = 'eazinvoice_bootstrap_owner' AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1')
  );

-- The bootstrap owner is permitted only for rows created by this fixed function
-- while the transaction is bound to the generated business identity.
ALTER TABLE eazinvoice_ledger_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE eazinvoice_ledger_accounts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eazinvoice_ledger_bootstrap ON eazinvoice_ledger_accounts;
CREATE POLICY eazinvoice_ledger_bootstrap ON eazinvoice_ledger_accounts
  USING (eazinvoice_rls_bypass() OR business_id = eazinvoice_current_business_id()
    OR (session_user = 'eazinvoice_provisioner' AND current_user = 'eazinvoice_bootstrap_owner'
      AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1'))
  WITH CHECK (eazinvoice_rls_bypass() OR business_id = eazinvoice_current_business_id()
    OR (session_user = 'eazinvoice_provisioner' AND current_user = 'eazinvoice_bootstrap_owner'
      AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1'));

ALTER TABLE eazinvoice_business_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE eazinvoice_business_audit_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eazinvoice_audit_bootstrap ON eazinvoice_business_audit_events;
CREATE POLICY eazinvoice_audit_bootstrap ON eazinvoice_business_audit_events
  USING (eazinvoice_rls_bypass() OR business_id = eazinvoice_current_business_id()
    OR (session_user = 'eazinvoice_provisioner' AND current_user = 'eazinvoice_bootstrap_owner'
      AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1'))
  WITH CHECK (eazinvoice_rls_bypass() OR business_id = eazinvoice_current_business_id()
    OR (session_user = 'eazinvoice_provisioner' AND current_user = 'eazinvoice_bootstrap_owner'
      AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1'));

CREATE OR REPLACE FUNCTION eazinvoice_bootstrap_company(
  p_idempotency_key text,
  p_request_fingerprint text,
  p_owner_user_id text,
  p_registration_category text,
  p_subscription_tier text,
  p_name text,
  p_legal_name text,
  p_financial_year text,
  p_start_date date,
  p_end_date date
) RETURNS TABLE (provisioning_id text, business_id text, entitlement_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_provisioning_id text;
  v_business_id text;
  v_existing_fingerprint text;
BEGIN
  IF session_user <> 'eazinvoice_provisioner' OR current_user <> 'eazinvoice_bootstrap_owner' THEN
    RAISE EXCEPTION 'unauthorized bootstrap caller';
  END IF;
  IF p_idempotency_key IS NULL OR p_request_fingerprint IS NULL OR p_owner_user_id IS NULL THEN
    RAISE EXCEPTION 'bootstrap identity is incomplete';
  END IF;
  IF p_registration_category NOT IN ('individual', 'company', 'group') THEN
    RAISE EXCEPTION 'unsupported registration category';
  END IF;
  IF p_subscription_tier IS NULL OR lower(p_subscription_tier) IN ('paid', 'trial', 'pro', 'business') THEN
    RAISE EXCEPTION 'paid or trial activation is forbidden during bootstrap';
  END IF;

  PERFORM set_config('app.bootstrap_function', 'company_bootstrap_v1', true);
  v_provisioning_id := 'prov_' || md5('provisioning:' || p_idempotency_key);
  v_business_id := 'biz_' || md5('business:' || p_idempotency_key);

  SELECT provisioning_id, request_fingerprint, COALESCE(business_id, v_business_id)
    INTO v_provisioning_id, v_existing_fingerprint, v_business_id
    FROM eazinvoice_company_provisionings
   WHERE idempotency_key = p_idempotency_key
   FOR UPDATE;
  IF FOUND THEN
    IF v_existing_fingerprint <> p_request_fingerprint THEN
      RAISE EXCEPTION 'conflicting provisioning request for idempotency key';
    END IF;
    RETURN QUERY SELECT v_provisioning_id, v_business_id, 'pending';
    RETURN;
  END IF;

  INSERT INTO eazinvoice_company_provisionings
    (provisioning_id, idempotency_key, request_fingerprint, owner_user_id, registration_category, subscription_tier, state)
  VALUES (v_provisioning_id, p_idempotency_key, p_request_fingerprint, p_owner_user_id, p_registration_category, p_subscription_tier, 'provisioning');

  INSERT INTO eazinvoice_businesses (id, owner_user_id, legacy_owner_user_id, name, legal_name, status, record)
  VALUES (v_business_id, p_owner_user_id, p_owner_user_id, p_name, p_legal_name, 'active', jsonb_build_object('provisioningVersion', 'company_bootstrap_v1'));
  UPDATE eazinvoice_company_provisionings SET business_id = v_business_id WHERE provisioning_id = v_provisioning_id;
  PERFORM set_config('app.business_id', v_business_id, true);

  INSERT INTO eazinvoice_business_settings (id, owner_user_id, company_id, business_id, record)
  VALUES ('settings_' || v_business_id, p_owner_user_id, v_business_id, v_business_id, '{}'::jsonb)
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO eazinvoice_team_members (id, owner_user_id, company_id, business_id, role, status, invited_by_user_id, accepted_user_id, record)
  VALUES ('member_' || v_business_id || '_' || p_owner_user_id, p_owner_user_id, v_business_id, v_business_id, 'owner', 'active', p_owner_user_id, p_owner_user_id, '{}'::jsonb)
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO eazinvoice_subscriptions (id, user_id, business_id, plan, status, amount, monthly_amount, annual_amount, billing_cycle, record)
  VALUES ('entitlement_' || v_business_id, p_owner_user_id, v_business_id, 'unsubscribed', 'pending', 0, 0, 0, 'none', jsonb_build_object('entitlementState', 'pending_unsubscribed'))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO eazinvoice_accounting_periods (id, business_id, owner_user_id, financial_year, period_type, period_key, start_date, end_date, status, record)
  VALUES ('period_' || v_business_id || '_' || p_financial_year, v_business_id, p_owner_user_id, p_financial_year, 'year', p_financial_year, p_start_date, p_end_date, 'open', '{}'::jsonb)
  ON CONFLICT (business_id, period_type, period_key) DO NOTHING;

  -- Immutable india-v1 chart template only; no balances or journal entries are created.
  INSERT INTO eazinvoice_ledger_accounts
    (id, owner_user_id, company_id, business_id, account_code, account_name, account_type, normal_balance, system_account, record)
  SELECT 'acct_' || v_business_id || '_' || account_code, p_owner_user_id, v_business_id, v_business_id,
         account_code, account_name, account_type, normal_balance, true,
         jsonb_build_object('templateVersion', 'india-v1', 'gstRelevant', gst_relevant)
    FROM (VALUES
      ('1110','Bank / Payment Clearing','asset','debit',false), ('1100','Accounts Receivable','asset','debit',false),
      ('2211','Input CGST Credit','asset','debit',true), ('2212','Input SGST Credit','asset','debit',true),
      ('2213','Input IGST Credit','asset','debit',true), ('2100','Accounts Payable','liability','credit',false),
      ('2201','Output CGST Payable','liability','credit',true), ('2202','Output SGST Payable','liability','credit',true),
      ('2203','Output IGST Payable','liability','credit',true), ('3100','Capital Account','equity','credit',false),
      ('4100','Sales Revenue','income','credit',false), ('5100','Operating Expense','expense','debit',false)
    ) AS chart(account_code, account_name, account_type, normal_balance, gst_relevant)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO eazinvoice_business_audit_events
    (id, owner_user_id, company_id, business_id, actor_user_id, actor_role, category, action, outcome, target_type, target_id, message, metadata, record)
  VALUES
    ('audit_' || v_provisioning_id || '_accepted', p_owner_user_id, v_business_id, v_business_id, p_owner_user_id, 'provisioner', 'company_provisioning', 'initialization_completed', 'success', 'business', v_business_id, 'Company bootstrap completed', jsonb_build_object('templateVersion','india-v1'), jsonb_build_object('provisioningId',v_provisioning_id));

  UPDATE eazinvoice_company_provisionings SET state = 'active', activated_at = now(), updated_at = now() WHERE provisioning_id = v_provisioning_id;
  RETURN QUERY SELECT v_provisioning_id, v_business_id, 'pending';
END;
$$;

ALTER FUNCTION eazinvoice_bootstrap_company(text, text, text, text, text, text, text, text, date, date) OWNER TO eazinvoice_bootstrap_owner;
REVOKE ALL ON FUNCTION eazinvoice_bootstrap_company(text, text, text, text, text, text, text, text, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION eazinvoice_bootstrap_company(text, text, text, text, text, text, text, text, date, date) TO eazinvoice_provisioner;

REVOKE ALL ON eazinvoice_company_provisionings, eazinvoice_businesses, eazinvoice_business_settings, eazinvoice_team_members, eazinvoice_subscriptions, eazinvoice_accounting_periods, eazinvoice_ledger_accounts, eazinvoice_business_audit_events FROM eazinvoice_provisioner;
GRANT SELECT, INSERT, UPDATE ON eazinvoice_company_provisionings, eazinvoice_businesses, eazinvoice_business_settings, eazinvoice_team_members, eazinvoice_subscriptions, eazinvoice_accounting_periods, eazinvoice_ledger_accounts, eazinvoice_business_audit_events TO eazinvoice_bootstrap_owner;

INSERT INTO eazinvoice_migrations (migration_name)
VALUES ('027_company_bootstrap_authority')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
