-- C1 canonical-company prerequisite gate; candidate-only, no activation.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ DECLARE companies oid; pk oid; business_pair oid;
BEGIN
  SELECT c.oid INTO companies FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='eazinvoice_companies' AND c.relkind='r';
  IF companies IS NULL THEN RAISE EXCEPTION 'C1 canonical company relation is unavailable'; END IF;
  SELECT i.indexrelid INTO pk FROM pg_index i WHERE i.indrelid=companies AND i.indisprimary AND i.indnkeyatts=1 AND i.indnatts=1 AND i.indisunique AND i.indisvalid AND i.indisready;
  IF pk IS NULL OR (SELECT array_agg(a.attname ORDER BY k.ord) FROM pg_index i CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(attnum,ord) JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.attnum WHERE i.indexrelid=pk) IS DISTINCT FROM ARRAY['id']::text[] THEN RAISE EXCEPTION 'C1 canonical company primary key must be exactly id'; END IF;
  IF (SELECT format_type(a.atttypid,a.atttypmod) FROM pg_attribute a WHERE a.attrelid=companies AND a.attname='id' AND a.attnum>0) <> 'text' THEN RAISE EXCEPTION 'C1 canonical company id must be text'; END IF;
  SELECT c.oid INTO business_pair FROM pg_constraint c WHERE c.conrelid=companies AND c.conname='company_parent_pair_uq' AND c.contype='u' AND c.convalidated;
  IF business_pair IS NULL OR (SELECT array_agg(a.attname ORDER BY k.ord) FROM pg_constraint c CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY k(attnum,ord) JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum WHERE c.oid=business_pair) IS DISTINCT FROM ARRAY['id','business_id']::text[] THEN RAISE EXCEPTION 'C1 canonical company parent target must be id,business_id'; END IF;
END $$;
COMMIT;
