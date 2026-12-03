-- CANDIDATE ONLY; guarded historical uniqueness reconciliation.
-- No operation is registered or executed by the migration runner.
DO $$
DECLARE r record; old_oid oid; old_index_oid oid; replacement_oid oid; dep_count integer;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_vendor_bills','eazinvoice_vendor_bills_business_vendor_ref_idx','a2_vendor_bills_company_vendor_number_uq','index',''),
    ('eazinvoice_credit_notes','eazinvoice_credit_notes_business_id_credit_note_number_key','a2_credit_notes_company_number_unconditional_uq','constraint','UNIQUE (business_id, credit_note_number)'),
    ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_business_id_vendor_credit_number_key','a2_vendor_credits_company_number_unconditional_uq','constraint','UNIQUE (business_id, vendor_credit_number)'),
    ('eazinvoice_credit_notes','eazinvoice_credit_notes_idempotency_idx','a2_credit_notes_company_idempotency_uq','index',''),
    ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_idempotency_idx','a2_vendor_credits_company_idempotency_uq','index',''),
    ('eazinvoice_payment_reversals','eazinvoice_payment_reversals_idempotency_idx','a2_payment_reversals_company_idempotency_uq','index',''),
    ('eazinvoice_vendor_payment_reversals','eazinvoice_vendor_payment_reversals_idempotency_idx','a2_vendor_payment_reversals_company_idempotency_uq','index',''),
    ('eazinvoice_customer_refunds','eazinvoice_customer_refunds_idempotency_idx','a2_customer_refunds_company_idempotency_uq','index',''),
    ('eazinvoice_vendor_refunds','eazinvoice_vendor_refunds_idempotency_idx','a2_vendor_refunds_company_idempotency_uq','index','')
  ) AS v(table_name,old_name,replacement_name,old_kind,old_definition) LOOP
    SELECT c.oid,c.conindid INTO old_oid,old_index_oid FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname=r.table_name AND c.conname=r.old_name AND c.contype='u';
    IF r.old_kind='constraint' THEN
      IF old_oid IS NULL OR old_index_oid IS NULL OR (SELECT pg_get_constraintdef(old_oid,true)) IS DISTINCT FROM r.old_definition THEN RAISE EXCEPTION 'A2 historical constraint mismatch: %',r.old_name; END IF;
      SELECT c.oid INTO replacement_oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=r.replacement_name AND c.relkind='i';
      IF replacement_oid IS NULL OR NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid=replacement_oid AND i.indisunique AND i.indisvalid AND i.indisready AND i.indpred IS NULL AND i.indexprs IS NULL) THEN RAISE EXCEPTION 'A2 replacement constraint index invalid: %',r.replacement_name; END IF;
      SELECT count(*) INTO dep_count FROM pg_depend d WHERE d.refclassid='pg_constraint'::regclass AND d.refobjid=old_oid;
      IF dep_count <> 1 OR NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid='pg_class'::regclass AND d.objid=old_index_oid AND d.objsubid=0 AND d.refclassid='pg_constraint'::regclass AND d.refobjid=old_oid AND d.refobjsubid=0 AND d.deptype='i') THEN RAISE EXCEPTION 'A2 unexpected constraint dependency: %',r.old_name; END IF;
    ELSE
      SELECT c.oid INTO old_index_oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=r.old_name AND c.relkind='i';
      IF old_index_oid IS NULL THEN RAISE EXCEPTION 'A2 historical standalone index missing: %',r.old_name; END IF;
      SELECT c.oid INTO replacement_oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=r.replacement_name AND c.relkind='i';
      IF replacement_oid IS NULL OR NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid=replacement_oid AND i.indisunique AND i.indisvalid AND i.indisready) THEN RAISE EXCEPTION 'A2 replacement standalone index invalid: %',r.replacement_name; END IF;
      IF EXISTS (SELECT 1 FROM pg_depend d WHERE d.refclassid='pg_class'::regclass AND d.refobjid=old_index_oid) THEN RAISE EXCEPTION 'A2 unexpected standalone-index dependency: %',r.old_name; END IF;
    END IF;
  END LOOP;
  -- Removal remains a separately authorized final operation. This candidate
  -- never uses CASCADE and never removes an object before all guards pass.
END $$;
