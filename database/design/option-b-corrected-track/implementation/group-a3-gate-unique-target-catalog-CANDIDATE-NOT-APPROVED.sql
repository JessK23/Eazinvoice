-- Supplemental A3 gate: exact referenced-target catalog verification.
-- Candidate referenced-target gate: exact two-column immediate unique targets.
DO $$ DECLARE r record; idx oid; rel oid; attrs smallint[];
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_ledger_transactions','a3_ledger_transactions_company_id_uq',ARRAY['company_id','id']::text[]),
    ('eazinvoice_ledger_accounts','a3_ledger_accounts_company_id_uq',ARRAY['company_id','id']::text[]),
    ('eazinvoice_journal_entries','a3_journal_entries_company_id_uq',ARRAY['company_id','id']::text[]),
    ('eazinvoice_financial_events','a3_financial_events_company_id_uq',ARRAY['company_id','id']::text[]),
    ('eazinvoice_journal_entries','a3_journal_entries_company_id_event_uq',ARRAY['company_id','id','financial_event_id']::text[]),
    ('eazinvoice_financial_events','a3_financial_events_company_id_journal_uq',ARRAY['company_id','id','journal_id']::text[])
  ) v(relation_name,index_name,expected_cols) LOOP
    SELECT c.oid,i.indrelid INTO idx,rel FROM pg_class c JOIN pg_index i ON i.indexrelid=c.oid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=r.index_name AND c.relkind='i';
    IF rel IS DISTINCT FROM to_regclass('public.'||r.relation_name)::oid THEN RAISE EXCEPTION 'A3 unique-target gate failed: wrong owning relation %',r.index_name; END IF;
    IF idx IS NULL OR (SELECT count(*) FROM pg_class c JOIN pg_index i ON i.indexrelid=c.oid WHERE c.oid=idx)<>1 THEN RAISE EXCEPTION 'A3 unique-target gate failed: missing or duplicate index %',r.index_name; END IF;
    IF NOT (SELECT indnkeyatts=array_length(r.expected_cols,1) AND indnatts=array_length(r.expected_cols,1) AND indisunique AND indisvalid AND indisready AND indimmediate AND indpred IS NULL AND indexprs IS NULL AND cardinality(indclass)=array_length(r.expected_cols,1) AND cardinality(indcollation)=array_length(r.expected_cols,1) AND cardinality(indoption)=array_length(r.expected_cols,1) AND NOT EXISTS (SELECT 1 FROM unnest(indoption) AS opt(value) WHERE opt.value <> 0) AND indnullsnotdistinct IS FALSE FROM pg_index WHERE indexrelid=idx) THEN RAISE EXCEPTION 'A3 unique-target gate failed: incompatible index semantics %',r.index_name; END IF;
    IF (SELECT am.amname FROM pg_class c JOIN pg_am am ON am.oid=c.relam WHERE c.oid=idx) <> 'btree' THEN RAISE EXCEPTION 'A3 unique-target gate failed: unsupported access method %',r.index_name; END IF;
    IF (SELECT array_agg(a.attname ORDER BY k.ord) FROM pg_index i CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(attnum,ord) JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.attnum WHERE i.indexrelid=idx) IS DISTINCT FROM r.expected_cols THEN RAISE EXCEPTION 'A3 unique-target gate failed: wrong columns %',r.index_name; END IF;
  END LOOP;
END $$;
