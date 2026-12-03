-- EAZINVOICE CANDIDATE ONLY. NOT APPROVED, NOT EXECUTABLE, NOT IN A MANIFEST.
-- Structural compatibility only: no backfill, validation, RLS activation, or
-- ownership inference is performed by this unit.
-- Every ALTER is guarded by catalog checks so a missing historical column is a
-- review failure, never an implicit schema assumption.

CREATE TABLE IF NOT EXISTS eazinvoice_candidate_company_ownership_requirements (
  table_name text PRIMARY KEY,
  ownership_class text NOT NULL CHECK (ownership_class IN ('user','parent_business','company','global','specialized_authority','transition')),
  required_company_column text,
  required_business_column text,
  disposition text NOT NULL,
  activation_state text NOT NULL DEFAULT 'locked' CHECK (activation_state = 'locked'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

INSERT INTO eazinvoice_candidate_company_ownership_requirements
  (table_name, ownership_class, required_company_column, required_business_column, disposition)
VALUES
 ('eazinvoice_customers','company','company_id','business_id','company ownership and customer composite references'),
 ('eazinvoice_vendors','company','company_id','business_id','company ownership and vendor composite references'),
 ('eazinvoice_invoice_items','company','company_id','business_id','inherited invoice ownership; exact baseline key review required'),
 ('eazinvoice_invoices','company','company_id','business_id','invoice/customer composite reference'),
 ('eazinvoice_purchase_orders','company','company_id','business_id','company ownership; line compatibility review'),
 ('eazinvoice_purchase_order_items','company','company_id','business_id','inherited purchase-order ownership'),
 ('eazinvoice_vendor_bills','company','company_id','business_id','company ownership; vendor composite reference'),
 ('eazinvoice_payments','company','company_id','business_id','payment/allocation ownership'),
 ('eazinvoice_payment_allocations','company','company_id','business_id','payment/invoice composite references'),
 ('eazinvoice_payment_reversals','company','company_id','business_id','reversal ownership'),
 ('eazinvoice_payment_refund_reservations','company','company_id','business_id','refund reservation ownership'),
 ('eazinvoice_ledger_accounts','company','company_id','business_id','ledger ownership'),
 ('eazinvoice_ledger_entries','company','company_id','business_id','ledger ownership'),
 ('eazinvoice_journal_entries','company','company_id','business_id','journal ownership'),
 ('eazinvoice_accounting_periods','company','company_id','business_id','period ownership'),
 ('eazinvoice_bank_accounts','company','company_id','business_id','bank ownership'),
 ('eazinvoice_bank_transactions','company','company_id','business_id','bank transaction ownership'),
 ('eazinvoice_reconciliations','company','company_id','business_id','reconciliation ownership'),
 ('eazinvoice_documents','company','company_id','business_id','document ownership review'),
 ('eazinvoice_business_profiles','parent_business','NULL','business_id','parent-business profile'),
 ('eazinvoice_subscriptions','parent_business','NULL','business_id','billing authority requires company entitlement mapping'),
 ('eazinvoice_users','user',NULL,NULL,'individual account and User KYC authority'),
 ('eazinvoice_audit_events','global',NULL,NULL,'global audit infrastructure'),
 ('eazinvoice_global_security_audit_events','global',NULL,NULL,'global security audit infrastructure'),
 ('kyc_verification_cases','specialized_authority','company_id','business_id','042 compatibility and authority review'),
 ('kyc_effective_decisions','specialized_authority','company_id','business_id','052 candidate; trusted KYC authority review')
ON CONFLICT (table_name) DO UPDATE SET
  ownership_class = EXCLUDED.ownership_class,
  required_company_column = EXCLUDED.required_company_column,
  required_business_column = EXCLUDED.required_business_column,
  disposition = EXCLUDED.disposition;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT table_name FROM eazinvoice_candidate_company_ownership_requirements WHERE ownership_class='company' LOOP
    IF to_regclass('public.' || r.table_name) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS company_id text', r.table_name);
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I (company_id)', r.table_name || '_candidate_company_idx', r.table_name);
    END IF;
  END LOOP;
END $$;

-- Parent/company identity is never inferred or populated here. These indexes
-- only support later, explicitly mapped and validated composite constraints.
CREATE INDEX IF NOT EXISTS candidate_company_ownership_requirements_class_idx
  ON eazinvoice_candidate_company_ownership_requirements(ownership_class);

COMMENT ON TABLE eazinvoice_candidate_company_ownership_requirements IS
  'Candidate-only ownership inventory. Activation remains locked until historical mapping and PostgreSQL review.';
