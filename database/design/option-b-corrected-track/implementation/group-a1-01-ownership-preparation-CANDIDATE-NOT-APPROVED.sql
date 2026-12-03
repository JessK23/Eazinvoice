-- CANDIDATE ONLY; relocated from group-a1-core-accounting-structural.
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['eazinvoice_customers','eazinvoice_vendors','eazinvoice_invoices','eazinvoice_invoice_items','eazinvoice_payments','eazinvoice_payment_allocations','eazinvoice_purchase_orders','eazinvoice_purchase_order_items'] LOOP IF to_regclass('public.'||t) IS NULL THEN RAISE EXCEPTION 'Required Batch A1 table missing: %',t; END IF; END LOOP; END $$;
ALTER TABLE eazinvoice_customers ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE eazinvoice_customers ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_vendors ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE eazinvoice_vendors ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_invoices ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE eazinvoice_invoices ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_invoice_items ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE eazinvoice_invoice_items ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_payments ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE eazinvoice_payments ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_payment_allocations ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_purchase_orders ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE eazinvoice_purchase_orders ADD COLUMN IF NOT EXISTS company_id text;
ALTER TABLE eazinvoice_purchase_order_items ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE eazinvoice_purchase_order_items ADD COLUMN IF NOT EXISTS company_id text;
DO $$
DECLARE t text; c text; actual_type text; expected_pk text; expected_pk_type text;
BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_customers','eazinvoice_vendors','eazinvoice_invoices','eazinvoice_invoice_items','eazinvoice_payments','eazinvoice_payment_allocations','eazinvoice_purchase_orders','eazinvoice_purchase_order_items'] LOOP
    FOREACH c IN ARRAY ARRAY['company_id','business_id'] LOOP
      SELECT format_type(a.atttypid,a.atttypmod) INTO actual_type FROM pg_attribute a WHERE a.attrelid=('public.'||t)::regclass AND a.attname=c AND NOT a.attisdropped;
      IF actual_type IS DISTINCT FROM 'text' THEN RAISE EXCEPTION 'Batch A1 type mismatch: %.% expected text, got %',t,c,actual_type; END IF;
    END LOOP;
    SELECT a.attname INTO expected_pk FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=i.indkey[0] WHERE i.indrelid=('public.'||t)::regclass AND i.indisprimary AND i.indnatts=1;
    IF expected_pk IS DISTINCT FROM CASE WHEN t IN ('eazinvoice_invoice_items','eazinvoice_purchase_order_items') THEN 'line_id' ELSE 'id' END THEN RAISE EXCEPTION 'Batch A1 primary key mismatch on %',t; END IF;
    SELECT format_type(a.atttypid,a.atttypmod) INTO expected_pk_type FROM pg_attribute a WHERE a.attrelid=('public.'||t)::regclass AND a.attname=expected_pk AND NOT a.attisdropped;
    IF expected_pk_type IS DISTINCT FROM 'text' THEN RAISE EXCEPTION 'Batch A1 primary key type mismatch on %: %',t,expected_pk_type; END IF;
  END LOOP;
END $$;

DO $$
DECLARE company_id_type text; company_business_type text; parent_business_id_type text; t text; c text; actual_type text;
BEGIN
  SELECT format_type(a.atttypid,a.atttypmod) INTO company_id_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_companies'::regclass AND a.attname='id' AND NOT a.attisdropped;
  SELECT format_type(a.atttypid,a.atttypmod) INTO company_business_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_companies'::regclass AND a.attname='business_id' AND NOT a.attisdropped;
  SELECT format_type(a.atttypid,a.atttypmod) INTO parent_business_id_type FROM pg_attribute a WHERE a.attrelid='public.eazinvoice_businesses'::regclass AND a.attname='id' AND NOT a.attisdropped;
  IF company_id_type IS NULL OR company_business_type IS NULL OR parent_business_id_type IS NULL THEN RAISE EXCEPTION 'Batch A1 canonical company/business identifiers missing'; END IF;
  IF company_id_type IS DISTINCT FROM 'text' OR company_business_type IS DISTINCT FROM parent_business_id_type THEN RAISE EXCEPTION 'Batch A1 canonical identifier type mismatch: company id %, company business %, parent id %',company_id_type,company_business_type,parent_business_id_type; END IF;
  FOR t IN SELECT unnest(ARRAY['eazinvoice_customers','eazinvoice_vendors','eazinvoice_invoices','eazinvoice_invoice_items','eazinvoice_payments','eazinvoice_payment_allocations','eazinvoice_purchase_orders','eazinvoice_purchase_order_items']) LOOP
    FOREACH c IN ARRAY ARRAY['company_id','business_id'] LOOP
      SELECT format_type(a.atttypid,a.atttypmod) INTO actual_type FROM pg_attribute a WHERE a.attrelid=('public.'||t)::regclass AND a.attname=c AND NOT a.attisdropped;
      IF actual_type IS DISTINCT FROM CASE WHEN c='company_id' THEN company_id_type ELSE company_business_type END THEN RAISE EXCEPTION 'Batch A1 ownership compatibility mismatch: %.% (%)',t,c,actual_type; END IF;
    END LOOP;
  END LOOP;
END $$;

DO $$
DECLARE r record; child_type text; parent_type text;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_invoices','customer_id','eazinvoice_customers','id'),
    ('eazinvoice_invoice_items','invoice_id','eazinvoice_invoices','id'),
    ('eazinvoice_payments','invoice_id','eazinvoice_invoices','id'),
    ('eazinvoice_payment_allocations','payment_id','eazinvoice_payments','id'),
    ('eazinvoice_payment_allocations','invoice_id','eazinvoice_invoices','id'),
    ('eazinvoice_payment_allocations','reversed_by_allocation_id','eazinvoice_payment_allocations','id'),
    ('eazinvoice_purchase_orders','vendor_id','eazinvoice_vendors','id'),
    ('eazinvoice_purchase_order_items','purchase_order_id','eazinvoice_purchase_orders','id')
  ) AS v(child_table,child_column,parent_table,parent_column) LOOP
    SELECT format_type(a.atttypid,a.atttypmod) INTO child_type FROM pg_attribute a
      WHERE a.attrelid=('public.'||r.child_table)::regclass AND a.attname=r.child_column AND NOT a.attisdropped;
    SELECT format_type(a.atttypid,a.atttypmod) INTO parent_type FROM pg_attribute a
      WHERE a.attrelid=('public.'||r.parent_table)::regclass AND a.attname=r.parent_column AND NOT a.attisdropped;
    IF child_type IS NULL OR parent_type IS NULL OR child_type IS DISTINCT FROM parent_type THEN
      RAISE EXCEPTION 'Batch A1 relationship type mismatch: %.% (%) -> %.% (%)', r.child_table,r.child_column,child_type,r.parent_table,r.parent_column,parent_type;
    END IF;
  END LOOP;
END $$;
