-- Batch A3 Unit 02: expected company-scoped targets only; no creation occurs.
BEGIN READ ONLY;
SELECT 'eazinvoice_ledger_accounts',ARRAY['company_id','account_code']::text[],'company account identity' UNION ALL
SELECT 'eazinvoice_ledger_transactions',ARRAY['company_id','source_type','source_id']::text[],'company source identity' UNION ALL
SELECT 'eazinvoice_financial_events',ARRAY['company_id','idempotency_key']::text[],'company event idempotency' UNION ALL
SELECT 'eazinvoice_journal_entries',ARRAY['company_id','financial_event_id']::text[],'company journal event identity';
COMMIT;

-- Candidate DDL only; execution remains disabled by the descriptor and migration lockout.
-- These targets preserve historical predicates rather than inventing unconditional identity.
CREATE UNIQUE INDEX a3_ledger_accounts_company_code_uq ON eazinvoice_ledger_accounts(company_id,account_code);
CREATE UNIQUE INDEX a3_financial_events_company_idempotency_uq ON eazinvoice_financial_events(company_id,idempotency_key) WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
CREATE UNIQUE INDEX a3_journal_entries_company_event_uq ON eazinvoice_journal_entries(company_id,financial_event_id) WHERE financial_event_id IS NOT NULL;
CREATE UNIQUE INDEX a3_financial_events_company_journal_uq ON eazinvoice_financial_events(company_id,journal_id) WHERE journal_id IS NOT NULL;
-- Nonpartial, FK-compatible reciprocal targets. NULL values remain optional under MATCH SIMPLE.
CREATE UNIQUE INDEX a3_journal_entries_company_id_event_uq ON eazinvoice_journal_entries(company_id,id,financial_event_id);
CREATE UNIQUE INDEX a3_financial_events_company_id_journal_uq ON eazinvoice_financial_events(company_id,id,journal_id);
CREATE UNIQUE INDEX a3_ledger_transactions_company_id_uq ON eazinvoice_ledger_transactions(company_id,id);
CREATE UNIQUE INDEX a3_ledger_accounts_company_id_uq ON eazinvoice_ledger_accounts(company_id,id);
CREATE UNIQUE INDEX a3_journal_entries_company_id_uq ON eazinvoice_journal_entries(company_id,id);
CREATE UNIQUE INDEX a3_financial_events_company_id_uq ON eazinvoice_financial_events(company_id,id);
