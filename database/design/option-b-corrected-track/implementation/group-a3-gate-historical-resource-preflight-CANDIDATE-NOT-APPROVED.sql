-- A3 C1 historical preflight: only pre-Unit01 objects are allowed here.
DO $$ DECLARE r record; rel oid; pk_count integer;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_ledger_accounts','id','text'),('eazinvoice_ledger_transactions','id','text'),('eazinvoice_ledger_entries','id','text'),('eazinvoice_journal_entries','id','text'),('eazinvoice_journal_lines','id','text'),('eazinvoice_financial_events','id','text'),('eazinvoice_financial_divergence_checks','id','bigint')
  ) v(relation_name,pk_column,pk_type) LOOP
    SELECT c.oid INTO rel FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=r.relation_name AND c.relkind='r';
    IF rel IS NULL THEN RAISE EXCEPTION 'A3 historical preflight missing relation %',r.relation_name; END IF;
    SELECT count(*) INTO pk_count FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=i.indkey[0] WHERE i.indrelid=rel AND i.indisprimary AND i.indnkeyatts=1 AND i.indnatts=1 AND a.attname=r.pk_column AND format_type(a.atttypid,a.atttypmod)=r.pk_type;
    IF pk_count<>1 THEN RAISE EXCEPTION 'A3 historical preflight primary key mismatch %',r.relation_name; END IF;
  END LOOP;
END $$;
