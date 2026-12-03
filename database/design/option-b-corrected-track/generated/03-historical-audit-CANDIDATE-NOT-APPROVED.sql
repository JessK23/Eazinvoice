-- eazinvoice_accounting_periods
SELECT 'eazinvoice_accounting_periods' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_accounting_periods WHERE company_id IS NULL;
SELECT 'eazinvoice_accounting_periods' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_accounting_periods x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_company_kyc_decisions
SELECT 'eazinvoice_company_kyc_decisions' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_company_kyc_decisions WHERE company_id IS NULL;
SELECT 'eazinvoice_company_kyc_decisions' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_company_kyc_decisions x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_company_kyc_profiles
SELECT 'eazinvoice_company_kyc_profiles' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_company_kyc_profiles WHERE company_id IS NULL;
SELECT 'eazinvoice_company_kyc_profiles' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_company_kyc_profiles x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_company_kyc_submissions
SELECT 'eazinvoice_company_kyc_submissions' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_company_kyc_submissions WHERE company_id IS NULL;
SELECT 'eazinvoice_company_kyc_submissions' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_company_kyc_submissions x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_customers
SELECT 'eazinvoice_customers' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_customers WHERE company_id IS NULL;
SELECT 'eazinvoice_customers' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_customers x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_invoices
SELECT 'eazinvoice_invoices' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_invoices WHERE company_id IS NULL;
SELECT 'eazinvoice_invoices' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_invoices x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_journal_entries
SELECT 'eazinvoice_journal_entries' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_journal_entries WHERE company_id IS NULL;
SELECT 'eazinvoice_journal_entries' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_journal_entries x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_journal_lines
SELECT 'eazinvoice_journal_lines' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_journal_lines WHERE company_id IS NULL;
SELECT 'eazinvoice_journal_lines' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_journal_lines x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_ledger_accounts
SELECT 'eazinvoice_ledger_accounts' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_ledger_accounts WHERE company_id IS NULL;
SELECT 'eazinvoice_ledger_accounts' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_ledger_accounts x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_ledger_entries
SELECT 'eazinvoice_ledger_entries' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_ledger_entries WHERE company_id IS NULL;
SELECT 'eazinvoice_ledger_entries' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_ledger_entries x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_ledger_transactions
SELECT 'eazinvoice_ledger_transactions' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_ledger_transactions WHERE company_id IS NULL;
SELECT 'eazinvoice_ledger_transactions' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_ledger_transactions x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_payment_allocations
SELECT 'eazinvoice_payment_allocations' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_payment_allocations WHERE company_id IS NULL;
SELECT 'eazinvoice_payment_allocations' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_payment_allocations x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_payments
SELECT 'eazinvoice_payments' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_payments WHERE company_id IS NULL;
SELECT 'eazinvoice_payments' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_payments x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_purchase_orders
SELECT 'eazinvoice_purchase_orders' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_purchase_orders WHERE company_id IS NULL;
SELECT 'eazinvoice_purchase_orders' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_purchase_orders x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;
-- eazinvoice_vendors
SELECT 'eazinvoice_vendors' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_vendors WHERE company_id IS NULL;
SELECT 'eazinvoice_vendors' AS table_name, count(*) AS orphan_parent_rows FROM eazinvoice_vendors x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;