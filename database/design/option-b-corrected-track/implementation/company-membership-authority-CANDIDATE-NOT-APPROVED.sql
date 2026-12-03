-- EAZINVOICE CANDIDATE ONLY. Depends on membership, entitlement and invitation units.
-- The guarded mutators below are deliberately SECURITY INVOKER. A future R4
-- authority boundary must restrict EXECUTE and establish trusted actor context;
-- caller-supplied owner booleans are not accepted.
CREATE OR REPLACE FUNCTION eazinvoice_assert_company_membership_scope(p_company_id text, p_business_id text, p_user_id text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM eazinvoice_company_memberships WHERE company_id = p_company_id AND business_id = p_business_id AND user_id = p_user_id AND membership_status = 'active') THEN RAISE EXCEPTION 'Active company membership required' USING ERRCODE = '42501'; END IF;
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_assert_no_downgrade(p_old text, p_new text) RETURNS void LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE old_rank integer := CASE p_old WHEN 'free' THEN 0 WHEN 'standard' THEN 1 WHEN 'pro' THEN 2 WHEN 'business' THEN 3 ELSE -1 END; new_rank integer := CASE p_new WHEN 'free' THEN 0 WHEN 'standard' THEN 1 WHEN 'pro' THEN 2 WHEN 'business' THEN 3 ELSE -1 END;
BEGIN IF old_rank < 0 OR new_rank < 0 OR new_rank < old_rank THEN RAISE EXCEPTION 'Direct subscription downgrade is prohibited' USING ERRCODE = '22023'; END IF; END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_suspend_company_membership(p_company_id text, p_business_id text, p_user_id text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
BEGIN
  PERFORM eazinvoice_lock_company_seats(p_company_id);
  UPDATE eazinvoice_company_memberships SET membership_status='suspended', suspended_at=now(), authorization_version=authorization_version+1 WHERE company_id=p_company_id AND business_id=p_business_id AND user_id=p_user_id AND membership_status='active' AND company_role <> 'owner';
  IF NOT FOUND THEN RAISE EXCEPTION 'Active non-owner membership is required' USING ERRCODE = '42501'; END IF;
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_revoke_company_membership(p_company_id text, p_business_id text, p_user_id text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
BEGIN
  PERFORM eazinvoice_lock_company_seats(p_company_id);
  UPDATE eazinvoice_company_memberships SET membership_status='revoked', revoked_at=now(), authorization_version=authorization_version+1 WHERE company_id=p_company_id AND business_id=p_business_id AND user_id=p_user_id AND membership_status <> 'revoked' AND company_role <> 'owner';
  IF NOT FOUND THEN RAISE EXCEPTION 'Revocable membership is required' USING ERRCODE = '42501'; END IF;
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_reactivate_company_membership(p_company_id text, p_business_id text, p_user_id text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE v_limit integer; v_used integer;
BEGIN
  PERFORM eazinvoice_lock_company_seats(p_company_id);
  SELECT additional_member_limit INTO v_limit FROM eazinvoice_company_entitlements WHERE company_id=p_company_id AND business_id=p_business_id AND entitlement_status='active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active company entitlement is required' USING ERRCODE = '42501'; END IF;
  SELECT count(*)::integer INTO v_used FROM eazinvoice_company_memberships WHERE company_id=p_company_id AND membership_status='active' AND company_role <> 'owner';
  IF v_used >= v_limit THEN RAISE EXCEPTION 'No company seat is available' USING ERRCODE = '53200'; END IF;
  UPDATE eazinvoice_company_memberships SET membership_status='active', activated_at=now(), authorization_version=authorization_version+1 WHERE company_id=p_company_id AND business_id=p_business_id AND user_id=p_user_id AND membership_status='suspended';
  IF NOT FOUND THEN RAISE EXCEPTION 'Suspended membership is required' USING ERRCODE = '42501'; END IF;
END; $$;
