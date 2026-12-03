-- Batch A3 Unit 01: candidate-only catalog preparation; never operational.
-- Candidate preparation: migration 013 added business_id but not company_id
-- to financial events; no historical values are populated here.
ALTER TABLE eazinvoice_financial_events ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_ledger_accounts ADD CONSTRAINT a3_ledger_accounts_company_fk FOREIGN KEY(company_id) REFERENCES eazinvoice_companies(id) NOT VALID;
ALTER TABLE eazinvoice_ledger_transactions ADD CONSTRAINT a3_ledger_transactions_company_fk FOREIGN KEY(company_id) REFERENCES eazinvoice_companies(id) NOT VALID;
ALTER TABLE eazinvoice_ledger_entries ADD CONSTRAINT a3_ledger_entries_company_fk FOREIGN KEY(company_id) REFERENCES eazinvoice_companies(id) NOT VALID;
ALTER TABLE eazinvoice_journal_entries ADD CONSTRAINT a3_journal_entries_company_fk FOREIGN KEY(company_id) REFERENCES eazinvoice_companies(id) NOT VALID;
ALTER TABLE eazinvoice_journal_lines ADD CONSTRAINT a3_journal_lines_company_fk FOREIGN KEY(company_id) REFERENCES eazinvoice_companies(id) NOT VALID;
ALTER TABLE eazinvoice_financial_events ADD CONSTRAINT a3_financial_events_company_fk FOREIGN KEY(company_id) REFERENCES eazinvoice_companies(id) NOT VALID;
ALTER TABLE eazinvoice_ledger_accounts ADD CONSTRAINT a3_ledger_accounts_company_business_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_ledger_transactions ADD CONSTRAINT a3_ledger_transactions_company_business_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_ledger_entries ADD CONSTRAINT a3_ledger_entries_company_business_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_journal_entries ADD CONSTRAINT a3_journal_entries_company_business_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_journal_lines ADD CONSTRAINT a3_journal_lines_company_business_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_financial_events ADD CONSTRAINT a3_financial_events_company_business_fk FOREIGN KEY(company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_ledger_accounts','id','text','company_id'),('eazinvoice_ledger_transactions','id','text','company_id'),('eazinvoice_ledger_entries','id','text','company_id'),
    ('eazinvoice_journal_entries','id','text','company_id'),('eazinvoice_journal_lines','id','text','company_id'),('eazinvoice_financial_events','id','text','company_id'),('eazinvoice_financial_divergence_checks','id','bigint',NULL::text)
  ) v(table_name,pk_column,pk_type,ownership_column) LOOP
    IF to_regclass('public.'||r.table_name) IS NULL THEN RAISE EXCEPTION 'A3 resource missing: %',r.table_name; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=i.indkey[0] WHERE i.indrelid=('public.'||r.table_name)::regclass AND i.indisprimary AND i.indnatts=1 AND a.attname=r.pk_column AND format_type(a.atttypid,a.atttypmod)=r.pk_type) THEN RAISE EXCEPTION 'A3 primary key identity mismatch: %',r.table_name; END IF;
    IF r.ownership_column IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid=('public.'||r.table_name)::regclass AND a.attname=r.ownership_column AND NOT a.attisdropped) THEN RAISE EXCEPTION 'A3 ownership column missing: %',r.table_name; END IF;
  END LOOP;
END $$;
