-- EAZINVOICE CANDIDATE ONLY. No role/grant execution is authorized.
-- These statements are prerequisites for a separately approved provisioning run.
REVOKE ALL ON eazinvoice_trusted_capabilities, eazinvoice_capability_revocations FROM PUBLIC;
REVOKE ALL ON eazinvoice_user_kyc_profiles, eazinvoice_user_kyc_submissions, eazinvoice_user_kyc_decisions FROM PUBLIC;
REVOKE ALL ON eazinvoice_company_kyc_profiles, eazinvoice_company_kyc_submissions, eazinvoice_company_kyc_decisions FROM PUBLIC;
REVOKE ALL ON eazinvoice_candidate_allocation_reversals, eazinvoice_candidate_refund_events, eazinvoice_candidate_payment_reversals FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_issue_capability(text,text,text,text,text,text,text,text,bigint,timestamptz,timestamptz,text,bytea,text,text,bytea) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_validate_capability(text,text,text,text,text,text,text,text,text,bigint,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_consume_mutation_capability(text,text,text,text,text,text,text,text,text,bigint,text,bytea) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_record_user_kyc_decision(text,text,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_record_company_kyc_decision(text,text,text,text,text,text,text) FROM PUBLIC;

-- Startup-read is a provisioning prerequisite, not an executable role change.
REVOKE ALL ON SCHEMA public FROM eazinvoice_startup_read;
GRANT USAGE ON SCHEMA public TO eazinvoice_startup_read;
REVOKE ALL ON eazinvoice_trusted_capabilities, eazinvoice_capability_revocations,
  eazinvoice_user_kyc_profiles, eazinvoice_user_kyc_submissions, eazinvoice_user_kyc_decisions,
  eazinvoice_company_kyc_profiles, eazinvoice_company_kyc_submissions, eazinvoice_company_kyc_decisions
  FROM eazinvoice_startup_read;
