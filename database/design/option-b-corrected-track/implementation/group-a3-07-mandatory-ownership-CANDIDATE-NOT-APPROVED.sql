-- Batch A3 Unit 07: company-owned versus platform-scoped ownership gate.
BEGIN READ ONLY;
SELECT * FROM (VALUES
 ('eazinvoice_ledger_accounts','company-owned'),('eazinvoice_ledger_transactions','company-owned'),('eazinvoice_ledger_entries','company-owned'),
 ('eazinvoice_journal_entries','company-owned'),('eazinvoice_journal_lines','company-owned'),('eazinvoice_financial_events','company-owned'),
 ('eazinvoice_financial_divergence_checks','source-dependent; do not force company ownership')
) v(relation_name,classification);
COMMIT;

-- Candidate enforcement only after historical ownership and validation gates.
ALTER TABLE eazinvoice_ledger_accounts ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_ledger_transactions ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_ledger_entries ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_journal_entries ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_journal_lines ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_financial_events ALTER COLUMN company_id SET NOT NULL;
