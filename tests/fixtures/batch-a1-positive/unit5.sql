DO $$ DECLARE historical_constraint_oid oid; supporting_index_oid oid; dependent_count integer; BEGIN
 SELECT c.oid,c.conindid INTO historical_constraint_oid,supporting_index_oid FROM pg_constraint c WHERE c.conname='eazinvoice_payment_allocations_business_idempotency_key_key' AND c.contype='u';
 IF historical_constraint_oid IS NULL OR supporting_index_oid IS NULL THEN RAISE EXCEPTION 'missing historical objects'; END IF;
 SELECT count(*) INTO dependent_count FROM pg_depend d WHERE d.classid='pg_constraint'::regclass AND d.refclassid='pg_class'::regclass AND d.refobjid=supporting_index_oid AND d.deptype IN ('n','a');
 IF dependent_count <> 0 THEN RAISE EXCEPTION 'unexpected dependency'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_class i JOIN pg_index x ON x.indexrelid=i.oid WHERE i.relkind='i' AND x.indisunique AND x.indisvalid AND x.indisready) THEN RAISE EXCEPTION 'replacement unavailable'; END IF;
 ALTER TABLE eazinvoice_payment_allocations DROP CONSTRAINT eazinvoice_payment_allocations_business_idempotency_key_key;
END $$;
