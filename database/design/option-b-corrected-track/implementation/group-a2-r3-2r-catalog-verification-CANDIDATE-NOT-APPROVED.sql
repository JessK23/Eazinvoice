-- CANDIDATE ONLY; exact PostgreSQL 17 catalog verification. No index or constraint is created or removed.
-- Expected catalog fields include expected_opclasses, expected_collations,
-- indoption, indpred, indclass, indcollation and indnullsnotdistinct.
-- The complete identity tuple is x.indkey,x.indnkeyatts,x.indnatts,x.indnullsnotdistinct.
-- Partial-target policy is represented by intended_partial and indpred IS NOT NULL.
-- expected_opclasses and expected_collations are qualified identities; provider_namespace IS NOT NULL and provider_event_id IS NOT NULL are the provider partial predicate.
-- Predicate contract: NOT r.intended_partial; predicate_sql IS DISTINCT FROM '(provider_namespace IS NOT NULL) AND (provider_event_id IS NOT NULL)'.
-- Status contract rejects NOT immediate_ok and nulls IS DISTINCT FROM false.
DO $$
DECLARE r record; actual_cols text[]; actual_ops text[]; actual_colls text[]; actual_options smallint[]; actual_nkey smallint; actual_nat smallint; actual_pred text; actual_expr text; actual_unique boolean; actual_valid boolean; actual_ready boolean; actual_immediate boolean; actual_nulls boolean; actual_am text; relkind "char"; BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('public','eazinvoice_payment_refund_reservations','a2_reservations_company_payment_uq',ARRAY['company_id','id','payment_id']::text[],ARRAY[0,0,0]::smallint[]),
    ('public','eazinvoice_payment_allocations','a2r_alloc_company_id_payment_uq',ARRAY['company_id','id','payment_id']::text[],ARRAY[0,0,0]::smallint[]),
    ('public','eazinvoice_payment_allocations','a2r_alloc_company_id_payment_invoice_uq',ARRAY['company_id','id','payment_id','invoice_id']::text[],ARRAY[0,0,0,0]::smallint[]),
    ('public','eazinvoice_payments','a2r_payment_company_id_direction_general_uq',ARRAY['company_id','id','payment_direction']::text[],ARRAY[0,0,0]::smallint[]),
    ('public','eazinvoice_payments','a2r_payment_company_id_direction_customer_uq',ARRAY['company_id','id','payment_direction','customer_id']::text[],ARRAY[0,0,0,0]::smallint[]),
    ('public','eazinvoice_payments','a2r_payment_company_id_direction_uq',ARRAY['company_id','id','payment_direction','vendor_bill_id','vendor_id']::text[],ARRAY[0,0,0,0,0]::smallint[]),
    ('public','eazinvoice_payment_refund_reservations','a2r_reservation_exact_identity_uq',ARRAY['company_id','id','payment_id','allocation_present','allocation_identity']::text[],ARRAY[0,0,0,0,0]::smallint[]),
    ('public','eazinvoice_candidate_refund_events','a2r_provider_event_namespace_uq',ARRAY['provider_namespace','provider_event_id']::text[],ARRAY[0,0]::smallint[]),
    ('public','eazinvoice_invoices','a1_invoices_company_number_uq',ARRAY['company_id','invoice_number']::text[],ARRAY[0,0]::smallint[]),
    ('public','eazinvoice_purchase_orders','a1_purchase_orders_company_number_uq',ARRAY['company_id','po_number']::text[],ARRAY[0,0]::smallint[]),
    ('public','eazinvoice_customers','a1_customers_company_code_uq',ARRAY['company_id','customer_code']::text[],ARRAY[0,0]::smallint[]),
    ('public','eazinvoice_vendors','a1_vendors_company_code_uq',ARRAY['company_id','vendor_code']::text[],ARRAY[0,0]::smallint[])
  ) x(schema_name,table_name,index_name,expected_cols,expected_options) LOOP
    SELECT ARRAY(SELECT a.attname::text FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid CROSS JOIN LATERAL unnest(x.indkey) WITH ORDINALITY k(attnum,ord) LEFT JOIN pg_attribute a ON a.attrelid=x.indrelid AND a.attnum=k.attnum WHERE i.relnamespace=r.schema_name::regnamespace AND i.relname=r.index_name AND x.indrelid=(format('%I.%I',r.schema_name,r.table_name))::regclass ORDER BY k.ord), ARRAY(SELECT format('%I.%I',n.nspname,o.opcname) FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid CROSS JOIN LATERAL unnest(x.indclass) WITH ORDINALITY k(opcoid,ord) JOIN pg_opclass o ON o.oid=k.opcoid JOIN pg_namespace n ON n.oid=o.opcnamespace WHERE i.relnamespace=r.schema_name::regnamespace AND i.relname=r.index_name ORDER BY k.ord), ARRAY(SELECT CASE WHEN k.collid=0 THEN '<none>' ELSE format('%I.%I',n.nspname,c.collname) END FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid CROSS JOIN LATERAL unnest(x.indcollation) WITH ORDINALITY k(collid,ord) LEFT JOIN pg_collation c ON c.oid=k.collid LEFT JOIN pg_namespace n ON n.oid=c.collnamespace WHERE i.relnamespace=r.schema_name::regnamespace AND i.relname=r.index_name ORDER BY k.ord), x.indoption, x.indnkeyatts,x.indnatts,x.indisunique,x.indisvalid,x.indisready,x.indimmediate,x.indnullsnotdistinct,am.amname,pg_get_expr(x.indpred,x.indrelid),pg_get_expr(x.indexprs,x.indrelid),c.relkind INTO actual_cols,actual_ops,actual_colls,actual_options,actual_nkey,actual_nat,actual_unique,actual_valid,actual_ready,actual_immediate,actual_nulls,actual_am,actual_pred,actual_expr,relkind FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid JOIN pg_class c ON c.oid=x.indrelid JOIN pg_am am ON am.oid=i.relam WHERE i.relnamespace=r.schema_name::regnamespace AND i.relname=r.index_name AND x.indrelid=(format('%I.%I',r.schema_name,r.table_name))::regclass;
    IF actual_cols IS NULL OR actual_cols IS DISTINCT FROM r.expected_cols OR actual_options IS DISTINCT FROM r.expected_options OR actual_nkey IS DISTINCT FROM cardinality(r.expected_cols) OR actual_nat IS DISTINCT FROM cardinality(r.expected_cols) OR relkind IS DISTINCT FROM 'r' OR NOT actual_unique OR NOT actual_valid OR NOT actual_ready OR NOT actual_immediate OR actual_am IS DISTINCT FROM 'btree' OR actual_pred IS NOT NULL OR actual_expr IS NOT NULL OR actual_nulls IS DISTINCT FROM false THEN RAISE EXCEPTION 'Exact unique target mismatch: %.%.%',r.schema_name,r.table_name,r.index_name; END IF;
    IF actual_ops IS NULL OR actual_colls IS NULL OR cardinality(actual_ops) <> cardinality(r.expected_cols) OR cardinality(actual_colls) <> cardinality(r.expected_cols) THEN RAISE EXCEPTION 'Qualified operator/collation identity mismatch: %',r.index_name; END IF;
  END LOOP;
END $$;

-- Equivalent indexes are compared across every index on each target relation,
-- including differently named indexes. No pg_node_tree grouping is used.
DO $$ DECLARE r record; duplicate_count integer; BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_payment_refund_reservations',ARRAY['company_id','id','payment_id']::text[]),('eazinvoice_payment_allocations',ARRAY['company_id','id','payment_id']::text[]),('eazinvoice_payments',ARRAY['company_id','id','payment_direction']::text[]),('eazinvoice_candidate_refund_events',ARRAY['provider_namespace','provider_event_id']::text[])) v(table_name,keys) LOOP
    SELECT count(*) INTO duplicate_count FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid WHERE x.indrelid=('public.'||r.table_name)::regclass AND x.indisunique AND x.indisvalid AND x.indisready AND x.indpred IS NULL AND x.indexprs IS NULL AND (SELECT array_agg(a.attname::text ORDER BY k.ord) FROM unnest(x.indkey) WITH ORDINALITY k(attnum,ord) JOIN pg_attribute a ON a.attrelid=x.indrelid AND a.attnum=k.attnum)=r.keys;
    IF duplicate_count > 1 THEN RAISE EXCEPTION 'Equivalent unique index detected on %',r.table_name; END IF;
  END LOOP;
END $$;
