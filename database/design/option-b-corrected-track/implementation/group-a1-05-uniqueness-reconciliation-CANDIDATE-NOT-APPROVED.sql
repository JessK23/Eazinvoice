-- CANDIDATE ONLY; never discovered or executed as a numbered migration.
-- Every activation path must first run the exact catalog guards below.
-- No historical business-scoped object may be dropped until its replacement
-- exists, is unique, and its dependent objects have been verified.

-- These are replacement targets, not evidence that the deployed schema has
-- the named columns or historical objects. Missing/ambiguous objects fail.
CREATE UNIQUE INDEX a1_invoices_company_number_uq
  ON eazinvoice_invoices(company_id, invoice_number)
  WHERE invoice_number IS NOT NULL AND invoice_number <> '';
CREATE UNIQUE INDEX a1_purchase_orders_company_number_uq
  ON eazinvoice_purchase_orders(company_id, po_number)
  WHERE po_number IS NOT NULL AND po_number <> '';
CREATE UNIQUE INDEX a1_customers_company_code_uq
  ON eazinvoice_customers(company_id, customer_code)
  WHERE customer_code IS NOT NULL AND customer_code <> '';
CREATE UNIQUE INDEX a1_vendors_company_code_uq
  ON eazinvoice_vendors(company_id, vendor_code)
  WHERE vendor_code IS NOT NULL AND vendor_code <> '';
CREATE UNIQUE INDEX a1_allocations_company_idempotency_uq
  ON eazinvoice_payment_allocations(company_id, idempotency_key);

-- Historical allocation uniqueness replacement guard. This block is a
-- prepared future operation and is intentionally not executable through the
-- migration runner. It rejects every unexpected catalog state.
DO $$
DECLARE
  old_constraint text := 'eazinvoice_payment_allocations_business_idempotency_key_key';
  old_def text;
  replacement_exists boolean;
  dependent_count integer;
  old_constraint_oid oid;
  old_index_oid oid;
  dep record;
BEGIN
  IF to_regclass('public.eazinvoice_payment_allocations') IS NULL THEN
    RAISE EXCEPTION 'A1 allocation replacement blocked: table missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute a
    WHERE a.attrelid = 'public.eazinvoice_payment_allocations'::regclass
      AND a.attname IN ('company_id','business_id','idempotency_key')
      AND NOT a.attisdropped
    GROUP BY a.attrelid HAVING count(*) = 3
  ) THEN
    RAISE EXCEPTION 'A1 allocation replacement blocked: required columns missing';
  END IF;
  SELECT pg_get_constraintdef(c.oid, true) INTO old_def
  FROM pg_constraint c
  WHERE c.conrelid = 'public.eazinvoice_payment_allocations'::regclass
    AND c.conname = old_constraint AND c.contype = 'u';
  IF old_def IS NULL OR old_def <> 'UNIQUE (business_id, idempotency_key)' THEN
    RAISE EXCEPTION 'A1 allocation replacement blocked: historical constraint mismatch';
  END IF;
  SELECT c.oid, c.conindid INTO old_constraint_oid, old_index_oid
  FROM pg_constraint c
  WHERE c.conrelid='public.eazinvoice_payment_allocations'::regclass
    AND c.conname=old_constraint AND c.contype='u';
  IF old_constraint_oid IS NULL OR old_index_oid IS NULL THEN
    RAISE EXCEPTION 'A1 allocation replacement blocked: historical constraint/index identity missing';
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM pg_class idx
    JOIN pg_index i ON i.indexrelid=idx.oid
    JOIN pg_class tbl ON tbl.oid=i.indrelid
    JOIN pg_namespace n ON n.oid=tbl.relnamespace
    WHERE n.nspname='public' AND tbl.relname='eazinvoice_payment_allocations'
      AND idx.relname='a1_allocations_company_idempotency_uq'
      AND i.indisunique AND i.indisvalid AND i.indisready
      AND i.indnkeyatts=2 AND i.indnatts=2
      AND i.indkey[0]=((SELECT attnum FROM pg_attribute WHERE attrelid=tbl.oid AND attname='company_id'))
      AND i.indkey[1]=((SELECT attnum FROM pg_attribute WHERE attrelid=tbl.oid AND attname='idempotency_key'))
      AND i.indpred IS NULL AND i.indexprs IS NULL
      AND i.indnullsnotdistinct IS FALSE
  ) INTO replacement_exists;
  IF NOT replacement_exists THEN
    RAISE EXCEPTION 'A1 allocation replacement blocked: replacement target unavailable';
  END IF;
  dependent_count := 0;
  FOR dep IN
    SELECT d.classid,d.objid,d.objsubid,d.refclassid,d.refobjid,d.refobjsubid,d.deptype,
           CASE WHEN d.refclassid='pg_constraint'::regclass AND d.refobjid=old_constraint_oid THEN 'historical constraint'
                WHEN d.refclassid='pg_class'::regclass AND d.refobjid=old_index_oid THEN 'supporting index'
                ELSE 'unexpected reference' END AS reference_kind
    FROM pg_depend d
    WHERE (d.refclassid='pg_constraint'::regclass AND d.refobjid=old_constraint_oid)
       OR (d.refclassid='pg_class'::regclass AND d.refobjid=old_index_oid)
  LOOP
    RAISE NOTICE 'A1 dependency classid=% objid=% objsubid=% refclassid=% refobjid=% refobjsubid=% deptype=% kind=%',dep.classid,dep.objid,dep.objsubid,dep.refclassid,dep.refobjid,dep.refobjsubid,dep.deptype,dep.reference_kind;
    -- PostgreSQL 17 expected internal relationship: the historical
    -- supporting index (exact object, no sub-object) is internally owned by
    -- the historical unique constraint. No catalog class or dependency type
    -- is accepted by category; every field must match this exact tuple.
    IF NOT (
      dep.classid = 'pg_class'::regclass
      AND dep.objid = old_index_oid
      AND dep.objsubid = 0
      AND dep.refclassid = 'pg_constraint'::regclass
      AND dep.refobjid = old_constraint_oid
      AND dep.refobjsubid = 0
      AND dep.deptype = 'i'
    ) THEN
      dependent_count := dependent_count + 1;
    END IF;
  END LOOP;
  IF dependent_count <> 0 THEN RAISE EXCEPTION 'A1 allocation replacement blocked: unexpected dependency identities'; END IF;
  EXECUTE format('ALTER TABLE public.eazinvoice_payment_allocations DROP CONSTRAINT %I', old_constraint);
END $$;
