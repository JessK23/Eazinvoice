-- Supplemental A3 gate: resource/column catalog verification.
-- Candidate catalog gate: execute only in an explicitly approved disposable target.
DO $$ DECLARE r record; rel_oid oid; pk_name text; pk_type text; company_count integer;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_ledger_accounts','eazinvoice_ledger_accounts_pkey','text',true),
    ('eazinvoice_ledger_transactions','eazinvoice_ledger_transactions_pkey','text',true),
    ('eazinvoice_ledger_entries','eazinvoice_ledger_entries_pkey','text',false),
    ('eazinvoice_journal_entries','eazinvoice_journal_entries_pkey','text',true),
    ('eazinvoice_journal_lines','eazinvoice_journal_lines_pkey','text',true),
    ('eazinvoice_financial_events','eazinvoice_financial_events_pkey','text',true),
    ('eazinvoice_financial_divergence_checks','financial_divergence_checks_pkey','bigint',false)
  ) v(relation_name,expected_pk,expected_type,requires_company) LOOP
    SELECT c.oid INTO rel_oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=r.relation_name AND c.relkind='r';
    IF rel_oid IS NULL THEN RAISE EXCEPTION 'A3 catalog gate failed: missing relation %',r.relation_name; END IF;
    SELECT c.conname, format_type(a.atttypid,a.atttypmod) INTO pk_name,pk_type
      FROM pg_constraint c JOIN unnest(c.conkey) WITH ORDINALITY k(attnum,ord) ON true
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum
      WHERE c.conrelid=rel_oid AND c.contype='p' GROUP BY c.conname,a.atttypid,a.atttypmod HAVING count(*)=1;
    IF pk_name IS DISTINCT FROM r.expected_pk OR pk_type IS DISTINCT FROM r.expected_type THEN RAISE EXCEPTION 'A3 catalog gate failed: primary key mismatch for %',r.relation_name; END IF;
    IF r.requires_company THEN SELECT count(*) INTO company_count FROM pg_attribute WHERE attrelid=rel_oid AND attname='company_id' AND NOT attisdropped; IF company_count<>1 THEN RAISE EXCEPTION 'A3 catalog gate failed: missing company_id on %',r.relation_name; END IF; END IF;
  END LOOP;
END $$;
