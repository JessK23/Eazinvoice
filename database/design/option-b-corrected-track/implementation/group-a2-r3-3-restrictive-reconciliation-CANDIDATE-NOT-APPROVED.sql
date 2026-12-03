-- CANDIDATE ONLY; guarded historical uniqueness reconciliation.
-- No DROP, CASCADE, rename, or other mutation is performed.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s';

-- Constraint-backed objects use pg_constraint. Standalone indexes use pg_class.
WITH targets(table_name,legacy_name,legacy_kind,replacement_name,expected_keys,expected_predicate) AS (VALUES
 ('eazinvoice_vendor_bills','eazinvoice_vendor_bills_business_vendor_ref_idx','index','a2_vendor_bills_company_vendor_number_uq','company_id,vendor_id,vendor_bill_number',''),
 ('eazinvoice_credit_notes','eazinvoice_credit_notes_business_id_credit_note_number_key','constraint','a2_credit_notes_company_number_unconditional_uq','business_id,credit_note_number',''),
 ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_business_id_vendor_credit_number_key','constraint','a2_vendor_credits_company_number_unconditional_uq','business_id,vendor_credit_number',''),
 ('eazinvoice_credit_notes','eazinvoice_credit_notes_idempotency_idx','index','a2_credit_notes_company_idempotency_uq','business_id,idempotency_key',''),
 ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_idempotency_idx','index','a2_vendor_credits_company_idempotency_uq','business_id,idempotency_key',''),
 ('eazinvoice_payment_reversals','eazinvoice_payment_reversals_idempotency_idx','index','a2_payment_reversals_company_idempotency_uq','business_id,idempotency_key',''),
 ('eazinvoice_vendor_payment_reversals','eazinvoice_vendor_payment_reversals_idempotency_idx','index','a2_vendor_payment_reversals_company_idempotency_uq','business_id,idempotency_key',''),
 ('eazinvoice_customer_refunds','eazinvoice_customer_refunds_idempotency_idx','index','a2_customer_refunds_company_idempotency_uq','business_id,idempotency_key',''),
 ('eazinvoice_vendor_refunds','eazinvoice_vendor_refunds_idempotency_idx','index','a2_vendor_refunds_company_idempotency_uq','business_id,idempotency_key',''))
SELECT t.*, c.oid AS legacy_constraint_oid, c.conindid AS constraint_index_oid,
       i.oid AS legacy_index_oid, repl.oid AS replacement_index_oid,
       CASE WHEN c.oid IS NOT NULL THEN pg_get_constraintdef(c.oid,true) END AS constraint_definition,
       pg_get_expr(ix.indpred,ix.indrelid) AS index_predicate,
       ix.indisunique,ix.indisvalid,ix.indisready,ix.indimmediate,am.amname AS access_method,
       dep.classid,dep.objid,dep.objsubid,dep.refclassid,dep.refobjid,dep.refobjsubid,dep.deptype
FROM targets t
LEFT JOIN pg_class rel ON rel.relname=t.table_name AND rel.relnamespace='public'::regnamespace
LEFT JOIN pg_constraint c ON t.legacy_kind='constraint' AND c.conrelid=rel.oid AND c.conname=t.legacy_name AND c.contype='u'
LEFT JOIN pg_class i ON t.legacy_kind='index' AND i.relname=t.legacy_name AND i.relnamespace='public'::regnamespace AND i.relkind='i'
LEFT JOIN pg_index ix ON ix.indexrelid=COALESCE(c.conindid,i.oid)
LEFT JOIN pg_class idxobj ON idxobj.oid=COALESCE(c.conindid,i.oid)
LEFT JOIN pg_am am ON am.oid=idxobj.relam
LEFT JOIN pg_class repl ON repl.relname=t.replacement_name AND repl.relnamespace='public'::regnamespace AND repl.relkind='i'
LEFT JOIN pg_depend dep ON dep.refclassid=CASE WHEN c.oid IS NOT NULL THEN 'pg_constraint'::regclass ELSE 'pg_class'::regclass END
 AND dep.refobjid=CASE WHEN c.oid IS NOT NULL THEN c.oid ELSE i.oid END;

-- Compare all indexes on each owning relation; do not filter by expected names.
SELECT t.relname AS table_name,idx.relname AS index_name,x.indisunique,x.indisvalid,x.indisready,x.indimmediate,
       am.amname,pg_get_indexdef(x.indexrelid),pg_get_expr(x.indpred,x.indrelid) AS predicate,x.indnullsnotdistinct,
       (SELECT array_agg(a.attname::text ORDER BY k.ord) FROM unnest(x.indkey) WITH ORDINALITY k(attnum,ord)
        LEFT JOIN pg_attribute a ON a.attrelid=x.indrelid AND a.attnum=k.attnum) AS ordered_attributes
FROM pg_index x JOIN pg_class idx ON idx.oid=x.indexrelid JOIN pg_class t ON t.oid=x.indrelid JOIN pg_am am ON am.oid=idx.relam
WHERE t.relnamespace='public'::regnamespace AND t.relname IN ('eazinvoice_vendor_bills','eazinvoice_credit_notes','eazinvoice_vendor_credits','eazinvoice_payment_reversals','eazinvoice_vendor_payment_reversals','eazinvoice_customer_refunds','eazinvoice_vendor_refunds');

-- Primary keys are excluded from any future restrictive operation.
SELECT c.conrelid::regclass AS relation_name,c.conname,c.oid,c.conindid,c.contype
FROM pg_constraint c WHERE c.contype='p' AND c.conrelid::regclass::text LIKE 'eazinvoice_%';

-- Executable fail-closed gate: every legacy object must be uniquely identified,
-- its replacement must already be ready, and no restrictive removal may proceed
-- until the catalog evidence is complete. This block only raises; it mutates nothing.
DO $$
DECLARE r record; n bigint; ready boolean; dep_n bigint;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_vendor_bills','eazinvoice_vendor_bills_business_vendor_ref_idx','index','a2_vendor_bills_company_vendor_number_uq'),
    ('eazinvoice_credit_notes','eazinvoice_credit_notes_business_id_credit_note_number_key','constraint','a2_credit_notes_company_number_unconditional_uq'),
    ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_business_id_vendor_credit_number_key','constraint','a2_vendor_credits_company_number_unconditional_uq'),
    ('eazinvoice_credit_notes','eazinvoice_credit_notes_idempotency_idx','index','a2_credit_notes_company_idempotency_uq'),
    ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_idempotency_idx','index','a2_vendor_credits_company_idempotency_uq'),
    ('eazinvoice_payment_reversals','eazinvoice_payment_reversals_idempotency_idx','index','a2_payment_reversals_company_idempotency_uq'),
    ('eazinvoice_vendor_payment_reversals','eazinvoice_vendor_payment_reversals_idempotency_idx','index','a2_vendor_payment_reversals_company_idempotency_uq'),
    ('eazinvoice_customer_refunds','eazinvoice_customer_refunds_idempotency_idx','index','a2_customer_refunds_company_idempotency_uq'),
    ('eazinvoice_vendor_refunds','eazinvoice_vendor_refunds_idempotency_idx','index','a2_vendor_refunds_company_idempotency_uq')
  ) v(table_name,legacy_name,legacy_kind,replacement_name)
  LOOP
    SELECT count(*) INTO n FROM pg_class rel
      JOIN pg_namespace ns ON ns.oid=rel.relnamespace
      LEFT JOIN pg_constraint c ON c.conrelid=rel.oid AND c.conname=r.legacy_name AND c.contype='u'
      LEFT JOIN pg_class i ON i.relname=r.legacy_name AND i.relnamespace=ns.oid AND i.relkind='i'
      WHERE ns.nspname='public' AND rel.relname=r.table_name
        AND ((r.legacy_kind='constraint' AND c.oid IS NOT NULL) OR (r.legacy_kind='index' AND i.oid IS NOT NULL));
    IF n<>1 THEN RAISE EXCEPTION 'A2 restrictive reconciliation failed: legacy identity % count %',r.legacy_name,n; END IF;
    SELECT count(*),bool_and(x.indisunique AND x.indisvalid AND x.indisready AND x.indimmediate)
      INTO n,ready FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid
      JOIN pg_class rel ON rel.oid=x.indrelid JOIN pg_namespace ns ON ns.oid=rel.relnamespace
      WHERE ns.nspname='public' AND rel.relname=r.table_name AND i.relname=r.replacement_name AND i.relkind='i';
    IF n<>1 OR NOT COALESCE(ready,false) THEN RAISE EXCEPTION 'A2 restrictive reconciliation failed: replacement % is absent or not ready',r.replacement_name; END IF;
  END LOOP;
END $$;

-- Material definition and dependency gate. Legacy and replacement inventories
-- are intentionally separate: replacement readiness alone is insufficient.
DO $$
DECLARE r record; oid_value oid; rel_oid oid; cols text[]; opts smallint[]; pred text; expr text; nulls boolean; unique_ok boolean; valid_ok boolean; ready_ok boolean; immediate_ok boolean; n bigint;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_vendor_bills','eazinvoice_vendor_bills_business_vendor_ref_idx','a2_vendor_bills_company_vendor_number_uq',ARRAY['business_id','vendor_id','vendor_bill_number']::text[],ARRAY['company_id','vendor_id','vendor_bill_number']::text[],'(COALESCE(vendor_bill_number, ''''::text) <> ''''::text)','(vendor_bill_number IS NOT NULL) AND (vendor_bill_number <> '''')'),
    ('eazinvoice_credit_notes','eazinvoice_credit_notes_business_id_credit_note_number_key','a2_credit_notes_company_number_unconditional_uq',ARRAY['business_id','credit_note_number']::text[],ARRAY['company_id','credit_note_number']::text[],NULL::text,NULL::text),
    ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_business_id_vendor_credit_number_key','a2_vendor_credits_company_number_unconditional_uq',ARRAY['business_id','vendor_credit_number']::text[],ARRAY['company_id','vendor_credit_number']::text[],NULL::text,NULL::text),
    ('eazinvoice_credit_notes','eazinvoice_credit_notes_idempotency_idx','a2_credit_notes_company_idempotency_uq',ARRAY['business_id','idempotency_key']::text[],ARRAY['company_id','idempotency_key']::text[],'(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')','(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')'),
    ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_idempotency_idx','a2_vendor_credits_company_idempotency_uq',ARRAY['business_id','idempotency_key']::text[],ARRAY['company_id','idempotency_key']::text[],'(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')','(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')'),
    ('eazinvoice_payment_reversals','eazinvoice_payment_reversals_idempotency_idx','a2_payment_reversals_company_idempotency_uq',ARRAY['business_id','idempotency_key']::text[],ARRAY['company_id','idempotency_key']::text[],'(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')','(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')'),
    ('eazinvoice_vendor_payment_reversals','eazinvoice_vendor_payment_reversals_idempotency_idx','a2_vendor_payment_reversals_company_idempotency_uq',ARRAY['business_id','idempotency_key']::text[],ARRAY['company_id','idempotency_key']::text[],'(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')','(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')'),
    ('eazinvoice_customer_refunds','eazinvoice_customer_refunds_idempotency_idx','a2_customer_refunds_company_idempotency_uq',ARRAY['business_id','idempotency_key']::text[],ARRAY['company_id','idempotency_key']::text[],'(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')','(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')'),
    ('eazinvoice_vendor_refunds','eazinvoice_vendor_refunds_idempotency_idx','a2_vendor_refunds_company_idempotency_uq',ARRAY['business_id','idempotency_key']::text[],ARRAY['company_id','idempotency_key']::text[],'(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')','(idempotency_key IS NOT NULL) AND (idempotency_key <> '''')')
  ) v(table_name,legacy_name,replacement_name,legacy_cols,replacement_cols,legacy_pred,replacement_pred)
  LOOP
    SELECT c.oid,rel.oid INTO oid_value,rel_oid FROM pg_constraint c JOIN pg_class rel ON rel.oid=c.conrelid JOIN pg_namespace ns ON ns.oid=rel.relnamespace WHERE ns.nspname='public' AND rel.relname=r.table_name AND c.conname=r.legacy_name AND c.contype='u';
    IF oid_value IS NULL THEN SELECT i.oid,rel.oid INTO oid_value,rel_oid FROM pg_class i JOIN pg_class rel ON rel.oid=(SELECT x.indrelid FROM pg_index x WHERE x.indexrelid=i.oid) JOIN pg_namespace ns ON ns.oid=rel.relnamespace WHERE ns.nspname='public' AND rel.relname=r.table_name AND i.relname=r.legacy_name AND i.relkind='i'; END IF;
    IF oid_value IS NULL THEN RAISE EXCEPTION 'A2 restrictive reconciliation failed: missing legacy object %',r.legacy_name; END IF;
    SELECT i.oid INTO oid_value FROM pg_class i JOIN pg_namespace ns ON ns.oid=i.relnamespace WHERE ns.nspname='public' AND i.relname=r.replacement_name AND i.relkind='i';
    IF oid_value IS NULL THEN RAISE EXCEPTION 'A2 restrictive reconciliation failed: missing replacement %',r.replacement_name; END IF;
    SELECT ARRAY(SELECT a.attname::text FROM pg_index x CROSS JOIN LATERAL unnest(x.indkey) WITH ORDINALITY k(attnum,ord) LEFT JOIN pg_attribute a ON a.attrelid=x.indrelid AND a.attnum=k.attnum WHERE x.indexrelid=oid_value ORDER BY k.ord),x.indoption::smallint[],x.indnullsnotdistinct,x.indisunique,x.indisvalid,x.indisready,x.indimmediate,pg_get_expr(x.indpred,x.indrelid),pg_get_expr(x.indexprs,x.indrelid) INTO cols,opts,nulls,unique_ok,valid_ok,ready_ok,immediate_ok,pred,expr FROM pg_index x WHERE x.indexrelid=oid_value;
    IF cols IS DISTINCT FROM r.replacement_cols OR opts IS DISTINCT FROM array_fill(0::smallint,ARRAY[cardinality(r.replacement_cols)]) OR pred IS DISTINCT FROM r.replacement_pred OR expr IS NOT NULL OR nulls IS DISTINCT FROM false OR NOT unique_ok OR NOT valid_ok OR NOT ready_ok OR NOT immediate_ok THEN RAISE EXCEPTION 'A2 restrictive reconciliation failed: incompatible replacement %',r.replacement_name; END IF;
    IF EXISTS (SELECT 1 FROM pg_depend d WHERE d.refobjid=oid_value AND d.refclassid='pg_class'::regclass AND d.deptype NOT IN ('a','i','n')) THEN RAISE EXCEPTION 'A2 restrictive reconciliation failed: unexpected replacement dependency %',r.replacement_name; END IF;
  END LOOP;
END $$;

COMMIT;
