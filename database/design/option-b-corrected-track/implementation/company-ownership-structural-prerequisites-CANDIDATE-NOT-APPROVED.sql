-- EAZINVOICE CANDIDATE ONLY. NOT APPROVED OR EXECUTABLE.
-- This unit fails closed: required historical objects/columns must exist before
-- ownership constraints or corrected RLS can be considered for activation.
DO $$
DECLARE t text; c text; required text[] := ARRAY[
  'eazinvoice_customers','eazinvoice_vendors','eazinvoice_invoices',
  'eazinvoice_invoice_items','eazinvoice_payments','eazinvoice_payment_allocations',
  'eazinvoice_payment_reversals','eazinvoice_credit_notes','eazinvoice_customer_refunds',
  'eazinvoice_vendor_bills','eazinvoice_vendor_credits','eazinvoice_vendor_refunds',
  'eazinvoice_ledger_accounts','eazinvoice_ledger_transactions','eazinvoice_ledger_entries',
  'eazinvoice_journal_entries','eazinvoice_journal_lines','eazinvoice_accounting_periods',
  'eazinvoice_bank_accounts','eazinvoice_bank_reconciliation_matches',
  'eazinvoice_bank_statement_import_batches','eazinvoice_bank_statement_lines',
  'eazinvoice_financial_events','eazinvoice_accounting_period_history',
  'eazinvoice_opening_balance_sets','eazinvoice_opening_balance_details',
  'eazinvoice_financial_years','eazinvoice_year_end_closes','eazinvoice_year_end_close_history',
  'eazinvoice_tax_registrations','eazinvoice_tds_transactions',
  'eazinvoice_transaction_compliance_snapshots','eazinvoice_business_number_counters'
];
BEGIN
  FOREACH t IN ARRAY required LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE EXCEPTION 'Required ownership table is missing: %', t USING ERRCODE='42P01';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=('public.'||t)::regclass AND attname='business_id' AND NOT attisdropped) THEN
      RAISE EXCEPTION 'Required parent ownership column is missing: %.business_id', t USING ERRCODE='42703';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=('public.'||t)::regclass AND attname='company_id' AND NOT attisdropped) THEN
      RAISE EXCEPTION 'Required company ownership column is missing: %.company_id', t USING ERRCODE='42703';
    END IF;
  END LOOP;
END $$;

-- These are structural prerequisites, not historical population. They must be
-- reviewed against exact source types before activation.
DO $$
BEGIN
  IF to_regclass('public.eazinvoice_companies') IS NULL THEN
    RAISE EXCEPTION 'Canonical company identity is required before ownership constraints' USING ERRCODE='42P01';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.eazinvoice_companies'::regclass AND contype='u' AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid='public.eazinvoice_companies'::regclass AND attname='id'),(SELECT attnum FROM pg_attribute WHERE attrelid='public.eazinvoice_companies'::regclass AND attname='business_id')]) THEN
    RAISE EXCEPTION 'Canonical company parent composite key is required' USING ERRCODE='23514';
  END IF;
END $$;
