-- CANDIDATE ONLY; generated from the maintained ownership specification.
DO $$ BEGIN IF to_regclass('public.eazinvoice_invoices') IS NULL OR to_regclass('public.eazinvoice_customers') IS NULL THEN RAISE EXCEPTION 'Composite ownership prerequisite missing' USING ERRCODE='42P01'; END IF; END $$;
ALTER TABLE eazinvoice_accounting_periods ADD CONSTRAINT candidate_eazinvoice_accounting_periods_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_customers ADD CONSTRAINT candidate_eazinvoice_customers_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_invoices ADD CONSTRAINT candidate_eazinvoice_invoices_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_journal_entries ADD CONSTRAINT candidate_eazinvoice_journal_entries_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_journal_lines ADD CONSTRAINT candidate_eazinvoice_journal_lines_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_ledger_accounts ADD CONSTRAINT candidate_eazinvoice_ledger_accounts_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_ledger_entries ADD CONSTRAINT candidate_eazinvoice_ledger_entries_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_ledger_transactions ADD CONSTRAINT candidate_eazinvoice_ledger_transactions_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT candidate_eazinvoice_payment_allocations_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_payments ADD CONSTRAINT candidate_eazinvoice_payments_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_purchase_orders ADD CONSTRAINT candidate_eazinvoice_purchase_orders_company_id_id_uq UNIQUE(company_id,id);
ALTER TABLE eazinvoice_vendors ADD CONSTRAINT candidate_eazinvoice_vendors_company_id_id_uq UNIQUE(company_id,id);

