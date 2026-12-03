-- Batch A3 Unit 06: candidate-only exact relationship and trigger validation.
-- Execution is intentionally blocked until a separately authorized prerequisite exists.
BEGIN;
SET LOCAL statement_timeout='10s';
DO $$ BEGIN
  RAISE EXCEPTION 'Unit06 execution blocked: trusted historical-audit and Unit05 dependency-reconciliation receipt is required';
END $$;

-- Exact 20-row contract. The same contract is required before and after validation.
DO $$
DECLARE phase integer; expected_validated boolean; r record; fk_role record; role_count integer; internal_count integer; expected_child_oid oid; child_oid oid; expected_parent_oid oid; actual_parent_oid oid; constraint_oid oid; target_oid oid; target_parent_oid oid; child_key int2[]; parent_key int2[]; actual_child text[]; actual_parent text[]; actual_child_types text[]; actual_parent_types text[]; n integer;
BEGIN
  FOR phase IN 1..2 LOOP
    expected_validated := (phase = 2);
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_ledger_entries','a3_ledger_entry_transaction_company_fk','eazinvoice_ledger_transactions',ARRAY['company_id','transaction_id']::text[],ARRAY['company_id','id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'a3_ledger_transactions_company_id_uq',false,false),
    ('eazinvoice_ledger_entries','a3_ledger_entry_account_company_fk','eazinvoice_ledger_accounts',ARRAY['company_id','account_id']::text[],ARRAY['company_id','id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'a3_ledger_accounts_company_id_uq',false,false),
    ('eazinvoice_journal_lines','a3_journal_line_entry_company_fk','eazinvoice_journal_entries',ARRAY['company_id','journal_id']::text[],ARRAY['company_id','id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'a3_journal_entries_company_id_uq',false,false),
    ('eazinvoice_journal_lines','a3_journal_line_account_company_fk','eazinvoice_ledger_accounts',ARRAY['company_id','account_id']::text[],ARRAY['company_id','id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'a3_ledger_accounts_company_id_uq',false,false),
    ('eazinvoice_journal_entries','a3_journal_event_company_fk','eazinvoice_financial_events',ARRAY['company_id','financial_event_id']::text[],ARRAY['company_id','id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'a3_financial_events_company_id_uq',false,false),
    ('eazinvoice_financial_events','a3_financial_event_journal_company_fk','eazinvoice_journal_entries',ARRAY['company_id','journal_id']::text[],ARRAY['company_id','id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'a3_journal_entries_company_id_uq',false,false),
    ('eazinvoice_financial_events','a3_financial_event_exact_journal_fk','eazinvoice_journal_entries',ARRAY['company_id','journal_id','id']::text[],ARRAY['company_id','id','financial_event_id']::text[],ARRAY['text','text','text']::text[],ARRAY['text','text','text']::text[],'a3_journal_entries_company_id_event_uq',true,true),
    ('eazinvoice_journal_entries','a3_journal_exact_financial_event_fk','eazinvoice_financial_events',ARRAY['company_id','financial_event_id','id']::text[],ARRAY['company_id','id','journal_id']::text[],ARRAY['text','text','text']::text[],ARRAY['text','text','text']::text[],'a3_financial_events_company_id_journal_uq',true,true),
    ('eazinvoice_ledger_accounts','a3_ledger_accounts_company_fk','eazinvoice_companies',ARRAY['company_id']::text[],ARRAY['id']::text[],ARRAY['text']::text[],ARRAY['text']::text[],'eazinvoice_companies_pkey',false,false),
    ('eazinvoice_ledger_transactions','a3_ledger_transactions_company_fk','eazinvoice_companies',ARRAY['company_id']::text[],ARRAY['id']::text[],ARRAY['text']::text[],ARRAY['text']::text[],'eazinvoice_companies_pkey',false,false),
    ('eazinvoice_ledger_entries','a3_ledger_entries_company_fk','eazinvoice_companies',ARRAY['company_id']::text[],ARRAY['id']::text[],ARRAY['text']::text[],ARRAY['text']::text[],'eazinvoice_companies_pkey',false,false),
    ('eazinvoice_journal_entries','a3_journal_entries_company_fk','eazinvoice_companies',ARRAY['company_id']::text[],ARRAY['id']::text[],ARRAY['text']::text[],ARRAY['text']::text[],'eazinvoice_companies_pkey',false,false),
    ('eazinvoice_journal_lines','a3_journal_lines_company_fk','eazinvoice_companies',ARRAY['company_id']::text[],ARRAY['id']::text[],ARRAY['text']::text[],ARRAY['text']::text[],'eazinvoice_companies_pkey',false,false),
    ('eazinvoice_financial_events','a3_financial_events_company_fk','eazinvoice_companies',ARRAY['company_id']::text[],ARRAY['id']::text[],ARRAY['text']::text[],ARRAY['text']::text[],'eazinvoice_companies_pkey',false,false),
    ('eazinvoice_ledger_accounts','a3_ledger_accounts_company_business_fk','eazinvoice_companies',ARRAY['company_id','business_id']::text[],ARRAY['id','business_id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'company_parent_pair_uq',false,false),
    ('eazinvoice_ledger_transactions','a3_ledger_transactions_company_business_fk','eazinvoice_companies',ARRAY['company_id','business_id']::text[],ARRAY['id','business_id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'company_parent_pair_uq',false,false),
    ('eazinvoice_ledger_entries','a3_ledger_entries_company_business_fk','eazinvoice_companies',ARRAY['company_id','business_id']::text[],ARRAY['id','business_id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'company_parent_pair_uq',false,false),
    ('eazinvoice_journal_entries','a3_journal_entries_company_business_fk','eazinvoice_companies',ARRAY['company_id','business_id']::text[],ARRAY['id','business_id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'company_parent_pair_uq',false,false),
    ('eazinvoice_journal_lines','a3_journal_lines_company_business_fk','eazinvoice_companies',ARRAY['company_id','business_id']::text[],ARRAY['id','business_id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'company_parent_pair_uq',false,false),
    ('eazinvoice_financial_events','a3_financial_events_company_business_fk','eazinvoice_companies',ARRAY['company_id','business_id']::text[],ARRAY['id','business_id']::text[],ARRAY['text','text']::text[],ARRAY['text','text']::text[],'company_parent_pair_uq',false,false)
  ) r(child_relation,constraint_name,parent_relation,child_columns,parent_columns,expected_child_types,expected_parent_types,target_index,expected_deferrable,expected_deferred) LOOP
    SELECT t.oid INTO expected_child_oid FROM pg_class t JOIN pg_namespace s ON s.oid=t.relnamespace WHERE s.nspname='public' AND t.relname=r.child_relation AND t.relkind='r' AND NOT t.relispartition;
    SELECT t.oid INTO expected_parent_oid FROM pg_class t JOIN pg_namespace s ON s.oid=t.relnamespace WHERE s.nspname='public' AND t.relname=r.parent_relation AND t.relkind='r' AND NOT t.relispartition;
    IF expected_child_oid IS NULL OR expected_parent_oid IS NULL THEN RAISE EXCEPTION 'Unit06 expected relation missing %',r.constraint_name; END IF;
    SELECT c.oid,c.conrelid,c.confrelid,c.conkey,c.confkey INTO constraint_oid,child_oid,actual_parent_oid,child_key,parent_key FROM pg_constraint c WHERE c.conrelid=expected_child_oid AND c.conname=r.constraint_name AND c.contype='f' AND c.conparentid=0;
    IF constraint_oid IS NULL OR child_oid IS DISTINCT FROM expected_child_oid OR actual_parent_oid IS DISTINCT FROM expected_parent_oid THEN RAISE EXCEPTION 'Unit06 exact parent or child mismatch %',r.constraint_name; END IF;
    SELECT count(*) INTO n FROM pg_constraint WHERE conrelid=child_oid AND conname=r.constraint_name AND contype='f'; IF n<>1 THEN RAISE EXCEPTION 'Unit06 expected exactly one relationship %',r.constraint_name; END IF;
    SELECT ARRAY(SELECT a.attname::text FROM pg_attribute a WHERE a.attrelid=child_oid AND a.attnum=ANY(child_key) ORDER BY array_position(child_key,a.attnum)),ARRAY(SELECT a.attname::text FROM pg_attribute a WHERE a.attrelid=actual_parent_oid AND a.attnum=ANY(parent_key) ORDER BY array_position(parent_key,a.attnum)),ARRAY(SELECT format_type(a.atttypid,a.atttypmod) FROM pg_attribute a WHERE a.attrelid=child_oid AND a.attnum=ANY(child_key) ORDER BY array_position(child_key,a.attnum)),ARRAY(SELECT format_type(a.atttypid,a.atttypmod) FROM pg_attribute a WHERE a.attrelid=actual_parent_oid AND a.attnum=ANY(parent_key) ORDER BY array_position(parent_key,a.attnum)) INTO actual_child,actual_parent,actual_child_types,actual_parent_types;
    IF actual_child IS DISTINCT FROM r.child_columns OR actual_parent IS DISTINCT FROM r.parent_columns OR actual_child_types IS DISTINCT FROM r.expected_child_types OR actual_parent_types IS DISTINCT FROM r.expected_parent_types THEN RAISE EXCEPTION 'Unit06 exact columns or types mismatch %',r.constraint_name; END IF;
    SELECT i.indexrelid,i.indrelid INTO target_oid,target_parent_oid FROM pg_index i JOIN pg_class ix ON ix.oid=i.indexrelid JOIN pg_namespace s ON s.oid=ix.relnamespace WHERE s.nspname='public' AND ix.relname=r.target_index AND ix.relkind='i';
    IF target_oid IS NULL OR target_parent_oid IS DISTINCT FROM expected_parent_oid OR (SELECT conindid FROM pg_constraint WHERE oid=constraint_oid) IS DISTINCT FROM target_oid THEN RAISE EXCEPTION 'Unit06 exact target index mismatch %',r.constraint_name; END IF;
    IF (SELECT convalidated FROM pg_constraint WHERE oid=constraint_oid) IS DISTINCT FROM expected_validated OR (SELECT conmatchtype FROM pg_constraint WHERE oid=constraint_oid)<>'s' OR (SELECT confupdtype FROM pg_constraint WHERE oid=constraint_oid)<>'a' OR (SELECT confdeltype FROM pg_constraint WHERE oid=constraint_oid)<>'a' OR (SELECT condeferrable FROM pg_constraint WHERE oid=constraint_oid) IS DISTINCT FROM r.expected_deferrable OR (SELECT condeferred FROM pg_constraint WHERE oid=constraint_oid) IS DISTINCT FROM r.expected_deferred THEN RAISE EXCEPTION 'Unit06 relationship state mismatch %',r.constraint_name; END IF;
    FOR fk_role IN SELECT * FROM (VALUES
      ('referencing_insert_check','RI_FKey_check_ins',5,expected_child_oid,expected_parent_oid,r.expected_deferrable,r.expected_deferred),
      ('referencing_update_check','RI_FKey_check_upd',17,expected_child_oid,expected_parent_oid,r.expected_deferrable,r.expected_deferred),
      ('referenced_update_action','RI_FKey_noaction_upd',17,expected_parent_oid,expected_child_oid,r.expected_deferrable,r.expected_deferred),
      ('referenced_delete_action','RI_FKey_noaction_del',9,expected_parent_oid,expected_child_oid,r.expected_deferrable,r.expected_deferred)
    ) fk(role_name,function_name,expected_tgtype,expected_relation,expected_constr_relation,expected_deferrable,expected_deferred) LOOP
      SELECT count(*) INTO role_count FROM pg_trigger tr JOIN pg_proc p ON p.oid=tr.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace WHERE tr.tgconstraint=constraint_oid AND tr.tgrelid=fk_role.expected_relation AND tr.tgconstrrelid=fk_role.expected_constr_relation AND tr.tgisinternal AND tr.tgenabled='O' AND pn.nspname='pg_catalog' AND p.proname=fk_role.function_name AND tr.tgtype=fk_role.expected_tgtype AND tr.tgdeferrable=fk_role.expected_deferrable AND tr.tginitdeferred=fk_role.expected_deferred;
      IF role_count<>1 THEN RAISE EXCEPTION 'Unit06 internal FK trigger role mismatch %/%',r.constraint_name,fk_role.role_name; END IF;
    END LOOP;
    SELECT count(*) INTO internal_count FROM pg_trigger WHERE tgconstraint=constraint_oid;
    IF internal_count<>4 THEN RAISE EXCEPTION 'Unit06 associated FK trigger cardinality mismatch %',r.constraint_name; END IF;
  END LOOP;
  IF phase = 1 THEN
    EXECUTE 'ALTER TABLE public.eazinvoice_ledger_entries VALIDATE CONSTRAINT a3_ledger_entry_transaction_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_ledger_entries VALIDATE CONSTRAINT a3_ledger_entry_account_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_journal_lines VALIDATE CONSTRAINT a3_journal_line_entry_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_journal_lines VALIDATE CONSTRAINT a3_journal_line_account_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_journal_entries VALIDATE CONSTRAINT a3_journal_event_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_financial_events VALIDATE CONSTRAINT a3_financial_event_journal_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_financial_events VALIDATE CONSTRAINT a3_financial_event_exact_journal_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_journal_entries VALIDATE CONSTRAINT a3_journal_exact_financial_event_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_ledger_accounts VALIDATE CONSTRAINT a3_ledger_accounts_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_ledger_transactions VALIDATE CONSTRAINT a3_ledger_transactions_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_ledger_entries VALIDATE CONSTRAINT a3_ledger_entries_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_journal_entries VALIDATE CONSTRAINT a3_journal_entries_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_journal_lines VALIDATE CONSTRAINT a3_journal_lines_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_financial_events VALIDATE CONSTRAINT a3_financial_events_company_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_ledger_accounts VALIDATE CONSTRAINT a3_ledger_accounts_company_business_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_ledger_transactions VALIDATE CONSTRAINT a3_ledger_transactions_company_business_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_ledger_entries VALIDATE CONSTRAINT a3_ledger_entries_company_business_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_journal_entries VALIDATE CONSTRAINT a3_journal_entries_company_business_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_journal_lines VALIDATE CONSTRAINT a3_journal_lines_company_business_fk';
    EXECUTE 'ALTER TABLE public.eazinvoice_financial_events VALIDATE CONSTRAINT a3_financial_events_company_business_fk';
  END IF;
  END LOOP;
END $$;
DO $$
DECLARE t record; expected_trigger_relation_oid oid; trigger_oid oid; attrs text[]; fn_schema text; fn_name text; fn_args text; fn_return text; owner_schema text; owner_relation text; associated_constraint oid;
BEGIN
  FOR t IN SELECT * FROM (VALUES
    ('a3_posted_automatic_event_event_ct','eazinvoice_financial_events','a3_check_posted_automatic_event','a3_posted_automatic_event_event_ct','t',true,true,ARRAY[]::text[]),
    ('a3_posted_automatic_event_journal_ct','eazinvoice_journal_entries','a3_check_posted_automatic_event','a3_posted_automatic_event_journal_ct','t',true,true,ARRAY[]::text[]),
    ('a3_financial_source_authority_ct','eazinvoice_financial_events','a3_validate_financial_source_authority','a3_financial_source_authority_ct','t',true,true,ARRAY['source_type','source_id','business_id','company_id']::text[])
  ) t(trigger_name,expected_relation,expected_function,expected_constraint_name,expected_constraint_type,expected_deferrable,expected_deferred,expected_attrs) LOOP
    SELECT c.oid INTO expected_trigger_relation_oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=t.expected_relation AND c.relkind IN ('r','p');
    SELECT tr.oid,ns.nspname,p.proname,pg_get_function_identity_arguments(p.oid),format_type(p.prorettype,NULL),os.nspname,oc.relname,tr.tgconstraint,ARRAY(SELECT a.attname FROM unnest(tr.tgattr) WITH ORDINALITY x(attnum,ord) JOIN pg_attribute a ON a.attrelid=tr.tgrelid AND a.attnum=x.attnum ORDER BY x.ord) INTO trigger_oid,fn_schema,fn_name,fn_args,fn_return,owner_schema,owner_relation,associated_constraint,attrs FROM pg_trigger tr JOIN pg_class oc ON oc.oid=tr.tgrelid JOIN pg_namespace os ON os.oid=oc.relnamespace JOIN pg_proc p ON p.oid=tr.tgfoid JOIN pg_namespace ns ON ns.oid=p.pronamespace WHERE tr.tgrelid=expected_trigger_relation_oid AND tr.tgname=t.trigger_name;
    IF trigger_oid IS NULL OR owner_schema IS DISTINCT FROM 'public' OR owner_relation IS DISTINCT FROM t.expected_relation OR fn_schema IS DISTINCT FROM 'public' OR fn_name IS DISTINCT FROM t.expected_function OR fn_args IS DISTINCT FROM '' OR fn_return IS DISTINCT FROM 'trigger' OR associated_constraint=0 OR NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.oid=associated_constraint AND c.conname=t.expected_constraint_name AND c.contype=t.expected_constraint_type AND c.conrelid=expected_trigger_relation_oid AND c.condeferrable=t.expected_deferrable AND c.condeferred=t.expected_deferred) OR (SELECT tgtype FROM pg_trigger WHERE oid=trigger_oid)<>21 OR (SELECT tgenabled FROM pg_trigger WHERE oid=trigger_oid)<>'O' OR (SELECT tgisinternal FROM pg_trigger WHERE oid=trigger_oid) IS DISTINCT FROM false OR (SELECT tgdeferrable FROM pg_trigger WHERE oid=trigger_oid) IS DISTINCT FROM true OR (SELECT tginitdeferred FROM pg_trigger WHERE oid=trigger_oid) IS DISTINCT FROM true OR attrs IS DISTINCT FROM t.expected_attrs THEN RAISE EXCEPTION 'Unit06 exact application trigger contract mismatch %',t.trigger_name; END IF;
  END LOOP;
END $$;
COMMIT;
