BEGIN;

-- Candidate only. Do not add to the authoritative manifest until reviewed and
-- accepted against a disposable PostgreSQL 17 environment.

CREATE OR REPLACE FUNCTION public.eazinvoice_rls_bypass()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT false
$$;

CREATE OR REPLACE FUNCTION public.eazinvoice_bootstrap_context_valid_for_business(p_business_id text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT session_user = 'eazinvoice_provisioner'
     AND current_user = 'eazinvoice_bootstrap_owner'
     AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1'
     AND nullif(current_setting('app.business_id', true), '') = p_business_id
$$;

ALTER FUNCTION public.eazinvoice_bootstrap_context_valid_for_business(text)
  OWNER TO eazinvoice_bootstrap_owner;
REVOKE ALL ON FUNCTION public.eazinvoice_bootstrap_context_valid_for_business(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.eazinvoice_bootstrap_context_valid_for_business(text) TO eazinvoice_bootstrap_owner;
GRANT EXECUTE ON FUNCTION public.eazinvoice_bootstrap_context_valid_for_business(text) TO eazinvoice_tenant_runtime;

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'eazinvoice_business_profiles', 'eazinvoice_customers', 'eazinvoice_vendors',
    'eazinvoice_invoices', 'eazinvoice_purchase_orders', 'eazinvoice_payments',
    'eazinvoice_subscriptions', 'eazinvoice_reports', 'eazinvoice_team_members',
    'eazinvoice_approval_requests', 'eazinvoice_api_keys', 'eazinvoice_business_settings',
    'eazinvoice_compliance_tasks', 'eazinvoice_business_audit_events',
    'eazinvoice_ledger_accounts', 'eazinvoice_ledger_transactions', 'eazinvoice_ledger_entries',
    'eazinvoice_journal_entries', 'eazinvoice_journal_lines', 'eazinvoice_financial_events',
    'eazinvoice_vendor_bills', 'eazinvoice_credit_notes', 'eazinvoice_vendor_credits',
    'eazinvoice_payment_reversals', 'eazinvoice_vendor_payment_reversals',
    'eazinvoice_customer_refunds', 'eazinvoice_vendor_refunds', 'eazinvoice_bank_accounts',
    'eazinvoice_bank_statement_import_batches', 'eazinvoice_bank_statement_lines',
    'eazinvoice_bank_reconciliation_matches', 'eazinvoice_tax_registrations',
    'eazinvoice_transaction_compliance_snapshots', 'eazinvoice_compliance_obligations',
    'eazinvoice_tds_transactions', 'eazinvoice_accounting_periods',
    'eazinvoice_accounting_period_history', 'eazinvoice_opening_balance_sets',
    'eazinvoice_opening_balance_details', 'eazinvoice_financial_years',
    'eazinvoice_year_end_closes', 'eazinvoice_year_end_close_history',
    'eazinvoice_records', 'eazinvoice_audit_events'
  ] LOOP
    IF to_regclass(table_name) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS eazinvoice_tenant_isolation ON public.%I', table_name);
      EXECUTE format(
        'CREATE POLICY eazinvoice_capability_tenant_isolation ON public.%I
         USING (public.eazinvoice_tenant_capability_valid_for_business(business_id)
                OR public.eazinvoice_bootstrap_context_valid_for_business(business_id))
         WITH CHECK (public.eazinvoice_tenant_capability_valid_for_business(business_id)
                     OR public.eazinvoice_bootstrap_context_valid_for_business(business_id))',
        table_name
      );
    END IF;
  END LOOP;
END $$;

DO $$
BEGIN
  IF to_regclass('public.eazinvoice_businesses') IS NOT NULL THEN
    DROP POLICY IF EXISTS eazinvoice_business_bootstrap ON public.eazinvoice_businesses;
    DROP POLICY IF EXISTS eazinvoice_business_tenant_isolation ON public.eazinvoice_businesses;
    CREATE POLICY eazinvoice_capability_business_isolation ON public.eazinvoice_businesses
      USING (public.eazinvoice_tenant_capability_valid_for_business(id)
             OR public.eazinvoice_bootstrap_context_valid_for_business(id))
      WITH CHECK (public.eazinvoice_tenant_capability_valid_for_business(id)
                  OR public.eazinvoice_bootstrap_context_valid_for_business(id));
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.eazinvoice_state_documents') IS NOT NULL THEN
    DROP POLICY IF EXISTS eazinvoice_state_documents_service_only ON public.eazinvoice_state_documents;
    CREATE POLICY eazinvoice_state_documents_bootstrap_only ON public.eazinvoice_state_documents
      USING (session_user = 'eazinvoice_provisioner'
             AND current_user = 'eazinvoice_bootstrap_owner'
             AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1')
      WITH CHECK (session_user = 'eazinvoice_provisioner'
                  AND current_user = 'eazinvoice_bootstrap_owner'
                  AND current_setting('app.bootstrap_function', true) = 'company_bootstrap_v1');
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.eazinvoice_ledger_accounts') IS NOT NULL THEN
    DROP POLICY IF EXISTS eazinvoice_ledger_bootstrap ON public.eazinvoice_ledger_accounts;
  END IF;
  IF to_regclass('public.eazinvoice_business_audit_events') IS NOT NULL THEN
    DROP POLICY IF EXISTS eazinvoice_audit_bootstrap ON public.eazinvoice_business_audit_events;
  END IF;
END $$;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('050_capability_bound_rls_remediation_candidate')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
