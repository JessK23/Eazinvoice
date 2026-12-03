-- EAZINVOICE CANDIDATE ONLY. Source-proven representative replacements.
-- Full financial-table coverage remains blocked where baseline company columns
-- are not yet established.
ALTER TABLE IF EXISTS eazinvoice_payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS eazinvoice_payment_allocations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eazinvoice_payment_allocations_tenant ON eazinvoice_payment_allocations;
DROP POLICY IF EXISTS payment_allocations_company_select ON eazinvoice_payment_allocations;
CREATE POLICY payment_allocations_company_select ON eazinvoice_payment_allocations FOR SELECT USING (eazinvoice_current_company_authorized(company_id,business_id,'read-payment-allocation'));
CREATE POLICY payment_allocations_company_insert ON eazinvoice_payment_allocations FOR INSERT WITH CHECK (eazinvoice_current_company_authorized(company_id,business_id,'create-payment-allocation'));
CREATE POLICY payment_allocations_company_update ON eazinvoice_payment_allocations FOR UPDATE USING (eazinvoice_current_company_authorized(company_id,business_id,'update-payment-allocation')) WITH CHECK (eazinvoice_current_company_authorized(company_id,business_id,'update-payment-allocation'));
CREATE POLICY payment_allocations_no_delete ON eazinvoice_payment_allocations FOR DELETE USING (false);

-- User/company KYC policies are repeated here as the coordinated replacement unit.
ALTER TABLE IF EXISTS eazinvoice_user_kyc_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS eazinvoice_user_kyc_submissions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_kyc_submission_select ON eazinvoice_user_kyc_submissions;
CREATE POLICY user_kyc_submission_select ON eazinvoice_user_kyc_submissions FOR SELECT USING (eazinvoice_current_user_authorized(user_id,'read-user-kyc'));
ALTER TABLE IF EXISTS eazinvoice_company_kyc_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS eazinvoice_company_kyc_submissions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS company_kyc_submission_select ON eazinvoice_company_kyc_submissions;
CREATE POLICY company_kyc_submission_select ON eazinvoice_company_kyc_submissions FOR SELECT USING (eazinvoice_current_company_authorized(company_id,business_id,'read-company-kyc'));

CREATE OR REPLACE VIEW eazinvoice_candidate_rls_policy_snapshot AS
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_catalog.pg_policies
WHERE schemaname='public' AND tablename IN ('eazinvoice_payment_allocations','eazinvoice_user_kyc_submissions','eazinvoice_company_kyc_submissions');
