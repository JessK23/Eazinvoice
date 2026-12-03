-- CANDIDATE ONLY. Group A/A1 structural preparation; execution is disabled.
-- Historical population, validation and activation require separate authorization.

DO $$
DECLARE
  r record;
BEGIN
  FOREACH r IN ARRAY ARRAY[
    ROW('eazinvoice_customers'), ROW('eazinvoice_vendors'), ROW('eazinvoice_invoices'),
    ROW('eazinvoice_invoice_items'), ROW('eazinvoice_payments'), ROW('eazinvoice_payment_allocations'),
    ROW('eazinvoice_purchase_orders'), ROW('eazinvoice_purchase_order_items')
  ] LOOP
    IF to_regclass(format('public.%s', r.f1)) IS NULL THEN
      RAISE EXCEPTION 'Required Batch A1 table is missing: %', r.f1 USING ERRCODE = '42P01';
    END IF;
  END LOOP;
END $$;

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
DECLARE c record;
BEGIN
  FOR c IN SELECT * FROM (VALUES
    ('eazinvoice_customers','business_id'),('eazinvoice_customers','company_id'),
    ('eazinvoice_vendors','business_id'),('eazinvoice_vendors','company_id'),
    ('eazinvoice_invoices','business_id'),('eazinvoice_invoices','company_id'),
    ('eazinvoice_invoice_items','business_id'),('eazinvoice_invoice_items','company_id'),
    ('eazinvoice_payments','business_id'),('eazinvoice_payments','company_id'),
    ('eazinvoice_payment_allocations','business_id'),('eazinvoice_payment_allocations','company_id'),
    ('eazinvoice_purchase_orders','business_id'),('eazinvoice_purchase_orders','company_id'),
    ('eazinvoice_purchase_order_items','business_id'),('eazinvoice_purchase_order_items','company_id')
  ) AS x(table_name,column_name) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_attribute a JOIN pg_class t ON t.oid=a.attrelid JOIN pg_namespace n ON n.oid=t.relnamespace
      WHERE n.nspname='public' AND t.relname=c.table_name AND a.attname=c.column_name AND NOT a.attisdropped
        AND format_type(a.atttypid,a.atttypmod)='text'
    ) THEN RAISE EXCEPTION 'Batch A1 ownership column missing or incompatible: %.%', c.table_name, c.column_name USING ERRCODE='42703'; END IF;
  END LOOP;
END $$;

ALTER TABLE eazinvoice_customers ADD CONSTRAINT a1_customers_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_vendors ADD CONSTRAINT a1_vendors_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_invoices ADD CONSTRAINT a1_invoices_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_payments ADD CONSTRAINT a1_payments_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_purchase_orders ADD CONSTRAINT a1_purchase_orders_company_uq UNIQUE (company_id,id);
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocations_company_uq UNIQUE (company_id,id);

ALTER TABLE eazinvoice_customers ADD CONSTRAINT a1_customers_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_vendors ADD CONSTRAINT a1_vendors_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_invoices ADD CONSTRAINT a1_invoices_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_purchase_orders ADD CONSTRAINT a1_purchase_orders_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_payments ADD CONSTRAINT a1_payments_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocations_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;

ALTER TABLE eazinvoice_invoices ADD CONSTRAINT a1_invoice_customer_company_fk FOREIGN KEY (company_id,customer_id) REFERENCES eazinvoice_customers(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_invoice_items ADD CONSTRAINT a1_invoice_item_invoice_company_fk FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payments ADD CONSTRAINT a1_payment_invoice_company_fk FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocation_payment_company_fk FOREIGN KEY (company_id,payment_id) REFERENCES eazinvoice_payments(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocation_invoice_company_fk FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_payment_allocations ADD CONSTRAINT a1_allocation_reversal_company_fk FOREIGN KEY (company_id,reversed_by_allocation_id) REFERENCES eazinvoice_payment_allocations(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_purchase_order_items ADD CONSTRAINT a1_purchase_item_order_company_fk FOREIGN KEY (company_id,purchase_order_id) REFERENCES eazinvoice_purchase_orders(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_purchase_orders ADD CONSTRAINT a1_purchase_order_vendor_company_fk FOREIGN KEY (company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_invoice_items ADD CONSTRAINT a1_invoice_items_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;
ALTER TABLE eazinvoice_purchase_order_items ADD CONSTRAINT a1_purchase_order_items_company_fk FOREIGN KEY (company_id,business_id) REFERENCES eazinvoice_companies(id,business_id) NOT VALID;

-- Read-only future audit; do not execute in this phase.
SELECT 'eazinvoice_customers' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_customers WHERE company_id IS NULL;
SELECT 'eazinvoice_vendors' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_vendors WHERE company_id IS NULL;
SELECT 'eazinvoice_invoices' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_invoices WHERE company_id IS NULL;
SELECT 'eazinvoice_invoice_items' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_invoice_items WHERE company_id IS NULL;
SELECT 'eazinvoice_payments' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_payments WHERE company_id IS NULL;
SELECT 'eazinvoice_payment_allocations' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_payment_allocations WHERE company_id IS NULL;
SELECT 'eazinvoice_purchase_orders' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_purchase_orders WHERE company_id IS NULL;
SELECT 'eazinvoice_purchase_order_items' AS table_name, count(*) AS missing_company_rows FROM eazinvoice_purchase_order_items WHERE company_id IS NULL;
SELECT 'a1_purchase_order_vendor_cross_company' AS check_name, count(*) AS violations
FROM eazinvoice_purchase_orders p JOIN eazinvoice_vendors v ON v.id=p.vendor_id
WHERE p.vendor_id IS NOT NULL AND (p.company_id IS DISTINCT FROM v.company_id OR p.business_id IS DISTINCT FROM v.business_id);
SELECT 'a1_invoice_customer_cross_company' AS check_name, count(*) AS violations
FROM eazinvoice_invoices i JOIN eazinvoice_customers c ON c.id=i.customer_id
WHERE i.customer_id IS NOT NULL AND (i.company_id IS DISTINCT FROM c.company_id OR i.business_id IS DISTINCT FROM c.business_id);
SELECT 'a1_allocation_reversal_cross_company' AS check_name, count(*) AS violations
FROM eazinvoice_payment_allocations a JOIN eazinvoice_payment_allocations r ON r.id=a.reversed_by_allocation_id
WHERE a.reversed_by_allocation_id IS NOT NULL AND (a.company_id IS DISTINCT FROM r.company_id OR a.business_id IS DISTINCT FROM r.business_id);
SELECT 'a1_invoice_number_duplicate' AS check_name, count(*) AS duplicate_groups
FROM (SELECT company_id, invoice_number FROM eazinvoice_invoices WHERE invoice_number IS NOT NULL GROUP BY company_id, invoice_number HAVING count(*)>1) d;
SELECT 'a1_purchase_order_number_duplicate' AS check_name, count(*) AS duplicate_groups
FROM (SELECT company_id, po_number FROM eazinvoice_purchase_orders WHERE po_number IS NOT NULL GROUP BY company_id, po_number HAVING count(*)>1) d;
SELECT 'a1_allocation_idempotency_duplicate' AS check_name, count(*) AS duplicate_groups
FROM (SELECT company_id, idempotency_key FROM eazinvoice_payment_allocations GROUP BY company_id, idempotency_key HAVING count(*)>1) d;
SELECT 'a1_missing_business_ownership' AS check_name, count(*) AS violations FROM eazinvoice_customers WHERE business_id IS NULL;
SELECT 'a1_invoice_item_orphan' AS check_name, count(*) AS violations FROM eazinvoice_invoice_items x LEFT JOIN eazinvoice_invoices i ON i.company_id=x.company_id AND i.id=x.invoice_id WHERE i.id IS NULL;
SELECT 'a1_purchase_item_orphan' AS check_name, count(*) AS violations FROM eazinvoice_purchase_order_items x LEFT JOIN eazinvoice_purchase_orders p ON p.company_id=x.company_id AND p.id=x.purchase_order_id WHERE p.id IS NULL;
SELECT 'a1_payment_invoice_cross_company' AS check_name, count(*) AS violations FROM eazinvoice_payments p JOIN eazinvoice_invoices i ON i.id=p.invoice_id WHERE p.invoice_id IS NOT NULL AND p.company_id IS DISTINCT FROM i.company_id;
SELECT 'a1_allocation_payment_cross_company' AS check_name, count(*) AS violations FROM eazinvoice_payment_allocations a JOIN eazinvoice_payments p ON p.id=a.payment_id WHERE a.company_id IS DISTINCT FROM p.company_id;
SELECT 'a1_allocation_invoice_cross_company' AS check_name, count(*) AS violations FROM eazinvoice_payment_allocations a JOIN eazinvoice_invoices i ON i.id=a.invoice_id WHERE a.company_id IS DISTINCT FROM i.company_id;

-- Activation remains separately gated: validate constraints, install immutability triggers,
-- and set NOT NULL only after historical mapping and application compatibility checks.

-- Company-specific uniqueness candidates. These are replacements for the historical
-- business-scoped keys only after duplicate audits pass; they are not executed here.
CREATE UNIQUE INDEX a1_invoices_company_number_uq ON eazinvoice_invoices(company_id, invoice_number) WHERE invoice_number IS NOT NULL;
CREATE UNIQUE INDEX a1_purchase_orders_company_number_uq ON eazinvoice_purchase_orders(company_id, po_number) WHERE po_number IS NOT NULL;
CREATE UNIQUE INDEX a1_customers_company_code_uq ON eazinvoice_customers(company_id, customer_code) WHERE customer_code IS NOT NULL;
CREATE UNIQUE INDEX a1_vendors_company_code_uq ON eazinvoice_vendors(company_id, vendor_code) WHERE vendor_code IS NOT NULL;
CREATE UNIQUE INDEX a1_allocations_company_idempotency_uq ON eazinvoice_payment_allocations(company_id, idempotency_key);

CREATE OR REPLACE FUNCTION eazinvoice_a1_ownership_immutable() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id OR NEW.business_id IS DISTINCT FROM OLD.business_id THEN
    RAISE EXCEPTION 'Batch A1 ownership is immutable for %', TG_TABLE_NAME USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER a1_customers_ownership_immutable BEFORE UPDATE ON eazinvoice_customers FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_vendors_ownership_immutable BEFORE UPDATE ON eazinvoice_vendors FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_invoices_ownership_immutable BEFORE UPDATE ON eazinvoice_invoices FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_invoice_items_ownership_immutable BEFORE UPDATE ON eazinvoice_invoice_items FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_payments_ownership_immutable BEFORE UPDATE ON eazinvoice_payments FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_payment_allocations_ownership_immutable BEFORE UPDATE ON eazinvoice_payment_allocations FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_purchase_orders_ownership_immutable BEFORE UPDATE ON eazinvoice_purchase_orders FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_purchase_order_items_ownership_immutable BEFORE UPDATE ON eazinvoice_purchase_order_items FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();

-- Future validation and activation statements; all require successful historical audits.
ALTER TABLE eazinvoice_customers VALIDATE CONSTRAINT a1_customers_company_fk;
ALTER TABLE eazinvoice_vendors VALIDATE CONSTRAINT a1_vendors_company_fk;
ALTER TABLE eazinvoice_invoices VALIDATE CONSTRAINT a1_invoices_company_fk;
ALTER TABLE eazinvoice_purchase_orders VALIDATE CONSTRAINT a1_purchase_orders_company_fk;
ALTER TABLE eazinvoice_payments VALIDATE CONSTRAINT a1_payments_company_fk;
ALTER TABLE eazinvoice_payment_allocations VALIDATE CONSTRAINT a1_allocations_company_fk;
ALTER TABLE eazinvoice_invoices VALIDATE CONSTRAINT a1_invoice_customer_company_fk;
ALTER TABLE eazinvoice_invoice_items VALIDATE CONSTRAINT a1_invoice_item_invoice_company_fk;
ALTER TABLE eazinvoice_payments VALIDATE CONSTRAINT a1_payment_invoice_company_fk;
ALTER TABLE eazinvoice_payment_allocations VALIDATE CONSTRAINT a1_allocation_payment_company_fk;
ALTER TABLE eazinvoice_payment_allocations VALIDATE CONSTRAINT a1_allocation_invoice_company_fk;
ALTER TABLE eazinvoice_payment_allocations VALIDATE CONSTRAINT a1_allocation_reversal_company_fk;
ALTER TABLE eazinvoice_purchase_order_items VALIDATE CONSTRAINT a1_purchase_item_order_company_fk;

ALTER TABLE eazinvoice_customers ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_vendors ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_invoices ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_invoice_items ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_payments ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_payment_allocations ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_purchase_orders ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_purchase_order_items ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE eazinvoice_customers ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_vendors ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_invoices ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_invoice_items ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_payments ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_payment_allocations ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_purchase_orders ALTER COLUMN business_id SET NOT NULL;
ALTER TABLE eazinvoice_purchase_order_items ALTER COLUMN business_id SET NOT NULL;
