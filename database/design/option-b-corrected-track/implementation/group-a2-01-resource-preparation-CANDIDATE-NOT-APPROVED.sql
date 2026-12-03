-- CANDIDATE ONLY; Batch A2 historical resources. No numbered migration.
-- Source: migrations 015, 016, 017, 023. Candidate resources are not created here.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_vendor_bills','eazinvoice_credit_notes','eazinvoice_vendor_credits','eazinvoice_payment_reversals','eazinvoice_vendor_payment_reversals','eazinvoice_customer_refunds','eazinvoice_vendor_refunds'] LOOP
    IF to_regclass('public.'||t) IS NULL THEN RAISE EXCEPTION 'Batch A2 historical table missing: %', t; END IF;
  END LOOP;
END $$;


-- Candidate-only resources are inspected only if separately created; they are
-- never treated as historical resources and are not created by this unit.
DO $$ DECLARE t text; c text; ty text; BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_payment_refund_reservations','eazinvoice_candidate_allocation_reversals','eazinvoice_candidate_payment_reversals','eazinvoice_candidate_refund_events'] LOOP
    IF to_regclass('public.'||t) IS NOT NULL THEN
      FOREACH c IN ARRAY ARRAY['id','company_id'] LOOP
        SELECT format_type(a.atttypid,a.atttypmod) INTO ty FROM pg_attribute a WHERE a.attrelid=('public.'||t)::regclass AND a.attname=c AND NOT a.attisdropped;
        IF ty IS DISTINCT FROM 'text' THEN RAISE EXCEPTION 'Batch A2 candidate type mismatch %.%: %',t,c,ty; END IF;
      END LOOP;
    END IF;
  END LOOP;
END $$;

-- Executable canonical and financial catalog gate. Unrelated primary-key
-- comparisons are excluded; unsupported vendor-payment provenance is explicit.
DO $$
DECLARE r record; child_type text; parent_type text; pk_name text; pk_type text; actual_key text[];
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_companies','id','eazinvoice_businesses','id'),
    ('eazinvoice_companies','business_id','eazinvoice_businesses','id'),
    ('eazinvoice_vendor_bills','vendor_id','eazinvoice_vendors','id'),
    ('eazinvoice_credit_notes','source_invoice_id','eazinvoice_invoices','id'),
    ('eazinvoice_credit_notes','customer_id','eazinvoice_customers','id'),
    ('eazinvoice_vendor_credits','source_vendor_bill_id','eazinvoice_vendor_bills','id'),
    ('eazinvoice_vendor_credits','vendor_id','eazinvoice_vendors','id'),
    ('eazinvoice_payment_reversals','original_payment_id','eazinvoice_payments','id'),
    ('eazinvoice_payment_reversals','invoice_id','eazinvoice_invoices','id'),
    ('eazinvoice_vendor_payment_reversals','vendor_bill_id','eazinvoice_vendor_bills','id'),
    ('eazinvoice_vendor_payment_reversals','vendor_id','eazinvoice_vendors','id'),
    ('eazinvoice_customer_refunds','source_credit_note_id','eazinvoice_credit_notes','id'),
    ('eazinvoice_customer_refunds','source_invoice_id','eazinvoice_invoices','id'),
    ('eazinvoice_customer_refunds','source_payment_id','eazinvoice_payments','id'),
    ('eazinvoice_customer_refunds','customer_id','eazinvoice_customers','id'),
    ('eazinvoice_vendor_refunds','source_vendor_credit_id','eazinvoice_vendor_credits','id'),
    ('eazinvoice_vendor_refunds','source_vendor_bill_id','eazinvoice_vendor_bills','id'),
    ('eazinvoice_vendor_refunds','vendor_id','eazinvoice_vendors','id')
  ) AS v(child_table,child_column,parent_table,parent_column) LOOP
    IF to_regclass('public.'||r.child_table) IS NULL OR to_regclass('public.'||r.parent_table) IS NULL THEN RAISE EXCEPTION 'Batch A2 financial catalog object missing: %.% -> %.%',r.child_table,r.child_column,r.parent_table,r.parent_column; END IF;
    SELECT format_type(a.atttypid,a.atttypmod) INTO child_type FROM pg_attribute a WHERE a.attrelid=('public.'||r.child_table)::regclass AND a.attname=r.child_column AND NOT a.attisdropped;
    SELECT format_type(a.atttypid,a.atttypmod) INTO parent_type FROM pg_attribute a WHERE a.attrelid=('public.'||r.parent_table)::regclass AND a.attname=r.parent_column AND NOT a.attisdropped;
    IF child_type IS NULL OR parent_type IS NULL OR child_type IS DISTINCT FROM parent_type THEN RAISE EXCEPTION 'Batch A2 financial type mismatch: %.% (%) -> %.% (%)',r.child_table,r.child_column,child_type,r.parent_table,r.parent_column,parent_type; END IF;
  END LOOP;
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_companies','eazinvoice_companies_pkey','id'),('eazinvoice_businesses','eazinvoice_businesses_pkey','id'),
    ('eazinvoice_vendor_bills','eazinvoice_vendor_bills_pkey','id'),('eazinvoice_credit_notes','eazinvoice_credit_notes_pkey','id'),
    ('eazinvoice_vendor_credits','eazinvoice_vendor_credits_pkey','id'),('eazinvoice_payment_reversals','eazinvoice_payment_reversals_pkey','id'),
    ('eazinvoice_vendor_payment_reversals','eazinvoice_vendor_payment_reversals_pkey','id'),('eazinvoice_customer_refunds','eazinvoice_customer_refunds_pkey','id'),
    ('eazinvoice_vendor_refunds','eazinvoice_vendor_refunds_pkey','id')
  ) AS v(table_name,expected_constraint,expected_column) LOOP
    SELECT conname, ARRAY(SELECT a.attname FROM pg_attribute a WHERE a.attrelid=c.conrelid AND a.attnum=ANY(c.conkey) ORDER BY array_position(c.conkey,a.attnum)) INTO pk_name,actual_key FROM pg_constraint c WHERE c.conrelid=('public.'||r.table_name)::regclass AND c.contype='p';
    IF pk_name IS DISTINCT FROM r.expected_constraint OR actual_key IS DISTINCT FROM ARRAY[r.expected_column] THEN RAISE EXCEPTION 'Batch A2 primary-key identity mismatch on %: %, key %',r.table_name,pk_name,actual_key; END IF;
    SELECT format_type(a.atttypid,a.atttypmod) INTO pk_type FROM pg_attribute a WHERE a.attrelid=('public.'||r.table_name)::regclass AND a.attname=r.expected_column AND NOT a.attisdropped;
    IF pk_type IS DISTINCT FROM 'text' THEN RAISE EXCEPTION 'Batch A2 primary-key type mismatch on %: %',r.table_name,pk_type; END IF;
  END LOOP;
END $$;

-- Candidate-only resources have a separate preparation gate. They are never
-- silently classified as verified when their authoritative definitions are absent.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_payment_refund_reservations','eazinvoice_candidate_allocation_reversals','eazinvoice_candidate_payment_reversals','eazinvoice_candidate_refund_events'] LOOP
    IF to_regclass('public.'||t) IS NULL THEN RAISE NOTICE 'Candidate-only preparation pending for %',t; END IF;
  END LOOP;
END $$;
ALTER TABLE eazinvoice_vendor_bills ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_credit_notes ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_vendor_credits ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_payment_reversals ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_customer_refunds ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_vendor_refunds ADD COLUMN IF NOT EXISTS company_id text;
DO $$ DECLARE t text; c text; ty text; company_id_type text; company_business_type text; parent_business_type text; BEGIN
  SELECT format_type(a.atttypid,a.atttypmod) INTO company_id_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_companies'::regclass AND a.attname='id' AND NOT a.attisdropped;
  SELECT format_type(a.atttypid,a.atttypmod) INTO company_business_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_companies'::regclass AND a.attname='business_id' AND NOT a.attisdropped;
  SELECT format_type(a.atttypid,a.atttypmod) INTO parent_business_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_businesses'::regclass AND a.attname='id' AND NOT a.attisdropped;
  IF company_business_type IS NULL OR parent_business_type IS NULL OR company_business_type IS DISTINCT FROM parent_business_type THEN RAISE EXCEPTION 'Batch A2 canonical business identifier mismatch: company %, parent %',company_business_type,parent_business_type; END IF;
  FOREACH t IN ARRAY ARRAY['eazinvoice_vendor_bills','eazinvoice_credit_notes','eazinvoice_vendor_credits','eazinvoice_payment_reversals','eazinvoice_vendor_payment_reversals','eazinvoice_customer_refunds','eazinvoice_vendor_refunds'] LOOP
    FOREACH c IN ARRAY ARRAY['id','business_id','company_id'] LOOP
      SELECT format_type(a.atttypid,a.atttypmod) INTO ty FROM pg_attribute a WHERE a.attrelid=('public.'||t)::regclass AND a.attname=c AND NOT a.attisdropped;
      IF ty IS DISTINCT FROM CASE WHEN c='business_id' THEN company_business_type WHEN c='company_id' THEN company_id_type ELSE 'text' END THEN RAISE EXCEPTION 'Batch A2 type mismatch %.%: %',t,c,ty; END IF;
    END LOOP;
  END LOOP;
END $$;

-- Ownership-column verification is intentionally after all preparation ALTERs.
DO $$ DECLARE t text; c text; ty text; company_id_type text; company_business_type text; parent_business_type text;
BEGIN
  SELECT format_type(a.atttypid,a.atttypmod) INTO company_id_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_companies'::regclass AND a.attname='id' AND NOT a.attisdropped;
  SELECT format_type(a.atttypid,a.atttypmod) INTO company_business_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_companies'::regclass AND a.attname='business_id' AND NOT a.attisdropped;
  SELECT format_type(a.atttypid,a.atttypmod) INTO parent_business_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_businesses'::regclass AND a.attname='id' AND NOT a.attisdropped;
  IF company_id_type IS NULL OR company_business_type IS NULL OR parent_business_type IS NULL OR company_business_type IS DISTINCT FROM parent_business_type THEN RAISE EXCEPTION 'Batch A2 canonical ownership type mismatch'; END IF;
  FOREACH t IN ARRAY ARRAY['eazinvoice_vendor_bills','eazinvoice_credit_notes','eazinvoice_vendor_credits','eazinvoice_payment_reversals','eazinvoice_vendor_payment_reversals','eazinvoice_customer_refunds','eazinvoice_vendor_refunds'] LOOP
    FOREACH c IN ARRAY ARRAY['company_id','business_id'] LOOP
      SELECT format_type(a.atttypid,a.atttypmod) INTO ty FROM pg_attribute a WHERE a.attrelid=('public.'||t)::regclass AND a.attname=c AND NOT a.attisdropped;
      IF ty IS DISTINCT FROM CASE WHEN c='company_id' THEN company_id_type ELSE company_business_type END THEN RAISE EXCEPTION 'Batch A2 ownership type mismatch %.%: %',t,c,ty; END IF;
    END LOOP;
  END LOOP;
END $$;
