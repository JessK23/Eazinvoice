-- EAZINVOICE CANDIDATE ONLY. SECURITY INVOKER until R4 supplies trusted authority.
CREATE OR REPLACE FUNCTION eazinvoice_finalize_user_kyc_submission(p_submission_id text,p_user_id text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  UPDATE eazinvoice_user_kyc_submissions SET status='submitted',finalized_at=now() WHERE id=p_submission_id AND user_id=p_user_id AND status IN ('draft','needs_correction');
  IF NOT FOUND THEN RAISE EXCEPTION 'User KYC submission cannot be finalized' USING ERRCODE='23514'; END IF;
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_record_user_kyc_decision(p_decision_id text,p_submission_id text,p_user_id text,p_decision text,p_authority_ref text,p_provider_event_id text DEFAULT NULL) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_status text; BEGIN
  SELECT status INTO v_status FROM eazinvoice_user_kyc_submissions WHERE id=p_submission_id AND user_id=p_user_id FOR UPDATE;
  IF NOT FOUND OR v_status NOT IN ('submitted','under_review') OR p_decision NOT IN ('approved','rejected','needs_correction','invalidated') OR p_authority_ref IS NULL OR p_authority_ref='' THEN RAISE EXCEPTION 'User KYC decision is invalid' USING ERRCODE='23514'; END IF;
  INSERT INTO eazinvoice_user_kyc_decisions VALUES(p_decision_id,p_submission_id,p_user_id,p_decision,NULL,p_authority_ref,p_provider_event_id,now());
  UPDATE eazinvoice_user_kyc_submissions SET status=CASE WHEN p_decision='approved' THEN 'approved' ELSE p_decision END WHERE id=p_submission_id AND user_id=p_user_id;
  UPDATE eazinvoice_user_kyc_profiles SET effective_status=CASE WHEN p_decision='approved' THEN 'verified' WHEN p_decision='rejected' THEN 'rejected' ELSE 'needs_correction' END,updated_at=now() WHERE id=(SELECT profile_id FROM eazinvoice_user_kyc_submissions WHERE id=p_submission_id);
  RETURN p_decision_id;
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_finalize_company_kyc_submission(p_submission_id text,p_company_id text,p_business_id text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  UPDATE eazinvoice_company_kyc_submissions SET status='submitted',finalized_at=now() WHERE id=p_submission_id AND company_id=p_company_id AND business_id=p_business_id AND status IN ('draft','needs_correction');
  IF NOT FOUND THEN RAISE EXCEPTION 'Company KYC submission cannot be finalized' USING ERRCODE='23514'; END IF;
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_record_company_kyc_decision(p_decision_id text,p_submission_id text,p_company_id text,p_business_id text,p_decision text,p_authority_ref text,p_provider_event_id text DEFAULT NULL) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_status text; BEGIN
  SELECT status INTO v_status FROM eazinvoice_company_kyc_submissions WHERE id=p_submission_id AND company_id=p_company_id AND business_id=p_business_id FOR UPDATE;
  IF NOT FOUND OR v_status NOT IN ('submitted','under_review') OR p_decision NOT IN ('approved','rejected','needs_correction','invalidated') OR p_authority_ref IS NULL OR p_authority_ref='' THEN RAISE EXCEPTION 'Company KYC decision is invalid' USING ERRCODE='23514'; END IF;
  INSERT INTO eazinvoice_company_kyc_decisions VALUES(p_decision_id,p_submission_id,p_company_id,p_business_id,p_decision,NULL,p_authority_ref,p_provider_event_id,now());
  UPDATE eazinvoice_company_kyc_submissions SET status=CASE WHEN p_decision='approved' THEN 'approved' ELSE p_decision END WHERE id=p_submission_id AND company_id=p_company_id AND business_id=p_business_id;
  UPDATE eazinvoice_company_kyc_profiles SET effective_status=CASE WHEN p_decision='approved' THEN 'verified' WHEN p_decision='rejected' THEN 'rejected' ELSE 'needs_correction' END,updated_at=now() WHERE id=(SELECT profile_id FROM eazinvoice_company_kyc_submissions WHERE id=p_submission_id AND company_id=p_company_id);
  RETURN p_decision_id;
END; $$;
REVOKE ALL ON FUNCTION eazinvoice_finalize_user_kyc_submission(text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_record_user_kyc_decision(text,text,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_finalize_company_kyc_submission(text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_record_company_kyc_decision(text,text,text,text,text,text,text) FROM PUBLIC;
