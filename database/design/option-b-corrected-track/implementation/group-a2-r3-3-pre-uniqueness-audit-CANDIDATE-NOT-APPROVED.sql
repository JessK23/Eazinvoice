-- CANDIDATE ONLY; read-only pre-uniqueness gate for Unit02 and Stage C.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s';

-- Exact historical A2 definitions plus applicable Stage C targets.
SELECT * FROM (VALUES
 ('eazinvoice_vendor_bills','vendor_bill_number','company_id,vendor_id,vendor_bill_number','vendor_bill_number IS NOT NULL','a2_vendor_bills_company_vendor_number_uq'),
 ('eazinvoice_credit_notes','credit_note_number','company_id,credit_note_number','none','a2_credit_notes_company_number_unconditional_uq'),
 ('eazinvoice_vendor_credits','vendor_credit_number','company_id,vendor_credit_number','none','a2_vendor_credits_company_number_unconditional_uq'),
 ('eazinvoice_credit_notes','idempotency_key','company_id,idempotency_key','idempotency_key IS NOT NULL','a2_credit_notes_company_idempotency_uq'),
 ('eazinvoice_vendor_credits','idempotency_key','company_id,idempotency_key','idempotency_key IS NOT NULL','a2_vendor_credits_company_idempotency_uq'),
 ('eazinvoice_payment_reversals','idempotency_key','company_id,idempotency_key','idempotency_key IS NOT NULL','a2_payment_reversals_company_idempotency_uq'),
 ('eazinvoice_vendor_payment_reversals','idempotency_key','company_id,idempotency_key','idempotency_key IS NOT NULL','a2_vendor_payment_reversals_company_idempotency_uq'),
 ('eazinvoice_customer_refunds','idempotency_key','company_id,idempotency_key','idempotency_key IS NOT NULL','a2_customer_refunds_company_idempotency_uq'),
 ('eazinvoice_vendor_refunds','idempotency_key','company_id,idempotency_key','idempotency_key IS NOT NULL','a2_vendor_refunds_company_idempotency_uq'),
 ('eazinvoice_invoices','invoice_number','company_id,invoice_number','invoice_number IS NOT NULL AND invoice_number <> '''','a1_invoices_company_number_uq'),
 ('eazinvoice_purchase_orders','po_number','company_id,po_number','po_number IS NOT NULL AND po_number <> '''','a1_purchase_orders_company_number_uq'),
 ('eazinvoice_payment_allocations','idempotency_key','company_id,idempotency_key','idempotency_key IS NOT NULL','a1_allocations_company_idempotency_uq'),
 ('eazinvoice_candidate_refund_events','provider_event_id','provider_namespace,provider_event_id','provider_namespace IS NOT NULL AND provider_event_id IS NOT NULL','a2r_provider_event_namespace_uq')
) v(table_name,identity_column,ordered_keys,predicate,replacement_name);

SELECT 'duplicate_vendor_bill_number',count(*) FROM (SELECT company_id,vendor_id,vendor_bill_number FROM eazinvoice_vendor_bills WHERE vendor_bill_number IS NOT NULL GROUP BY company_id,vendor_id,vendor_bill_number HAVING count(*)>1) d;
SELECT 'duplicate_credit_note_number',count(*) FROM (SELECT company_id,credit_note_number FROM eazinvoice_credit_notes GROUP BY company_id,credit_note_number HAVING count(*)>1) d;
SELECT 'duplicate_vendor_credit_number',count(*) FROM (SELECT company_id,vendor_credit_number FROM eazinvoice_vendor_credits GROUP BY company_id,vendor_credit_number HAVING count(*)>1) d;
SELECT 'duplicate_credit_note_idempotency',count(*) FROM (SELECT company_id,idempotency_key FROM eazinvoice_credit_notes WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) d;
SELECT 'duplicate_vendor_credit_idempotency',count(*) FROM (SELECT company_id,idempotency_key FROM eazinvoice_vendor_credits WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) d;
SELECT 'duplicate_payment_reversal_idempotency',count(*) FROM (SELECT company_id,idempotency_key FROM eazinvoice_payment_reversals WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) d;
SELECT 'duplicate_vendor_payment_reversal_idempotency',count(*) FROM (SELECT company_id,idempotency_key FROM eazinvoice_vendor_payment_reversals WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) d;
SELECT 'duplicate_customer_refund_idempotency',count(*) FROM (SELECT company_id,idempotency_key FROM eazinvoice_customer_refunds WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) d;
SELECT 'duplicate_vendor_refund_idempotency',count(*) FROM (SELECT company_id,idempotency_key FROM eazinvoice_vendor_refunds WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) d;
SELECT 'duplicate_invoice_number',count(*) FROM (SELECT company_id,invoice_number FROM eazinvoice_invoices WHERE invoice_number IS NOT NULL AND invoice_number<>'' GROUP BY company_id,invoice_number HAVING count(*)>1) d;
SELECT 'duplicate_purchase_number',count(*) FROM (SELECT company_id,po_number FROM eazinvoice_purchase_orders WHERE po_number IS NOT NULL AND po_number<>'' GROUP BY company_id,po_number HAVING count(*)>1) d;
SELECT 'duplicate_allocation_idempotency',count(*) FROM (SELECT company_id,idempotency_key FROM eazinvoice_payment_allocations WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) d;
SELECT 'duplicate_provider_namespace_event',count(*) FROM (SELECT provider_namespace,provider_event_id FROM eazinvoice_candidate_refund_events WHERE provider_namespace IS NOT NULL AND provider_event_id IS NOT NULL GROUP BY provider_namespace,provider_event_id HAVING count(*)>1) d;

-- Existing equivalents are evidence only; materially incompatible definitions fail the gate.
SELECT n.nspname, c.relname AS index_name, t.relname AS table_name, i.indisunique, i.indisvalid, i.indisready, pg_get_expr(i.indpred,i.indrelid) AS predicate, i.indnullsnotdistinct
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_index i ON i.indexrelid=c.oid JOIN pg_class t ON t.oid=i.indrelid
WHERE n.nspname='public' AND t.relname IN ('eazinvoice_invoices','eazinvoice_purchase_orders','eazinvoice_customers','eazinvoice_vendors','eazinvoice_payment_allocations','eazinvoice_payment_refund_reservations','eazinvoice_candidate_refund_events');

-- Fail-closed result contract: any mandatory duplicate or incompatible target
-- raises before COMMIT. Missing relations/columns fail through statement error.
DO $$ DECLARE v bigint; BEGIN
  SELECT count(*) INTO v FROM (SELECT company_id,vendor_id,vendor_bill_number FROM eazinvoice_vendor_bills WHERE vendor_bill_number IS NOT NULL GROUP BY company_id,vendor_id,vendor_bill_number HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: vendor bill number'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,credit_note_number FROM eazinvoice_credit_notes GROUP BY company_id,credit_note_number HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: credit note number'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,vendor_credit_number FROM eazinvoice_vendor_credits GROUP BY company_id,vendor_credit_number HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: vendor credit number'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,idempotency_key FROM eazinvoice_credit_notes WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: credit note idempotency'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,idempotency_key FROM eazinvoice_vendor_credits WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: vendor credit idempotency'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,idempotency_key FROM eazinvoice_payment_reversals WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: payment reversal idempotency'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,idempotency_key FROM eazinvoice_vendor_payment_reversals WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: vendor payment reversal idempotency'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,idempotency_key FROM eazinvoice_customer_refunds WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: customer refund idempotency'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,idempotency_key FROM eazinvoice_vendor_refunds WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: vendor refund idempotency'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,invoice_number FROM eazinvoice_invoices WHERE invoice_number IS NOT NULL AND invoice_number<>'' GROUP BY company_id,invoice_number HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: invoice number'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,po_number FROM eazinvoice_purchase_orders WHERE po_number IS NOT NULL AND po_number<>'' GROUP BY company_id,po_number HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: purchase number'; END IF;
  SELECT count(*) INTO v FROM (SELECT company_id,idempotency_key FROM eazinvoice_payment_allocations WHERE idempotency_key IS NOT NULL GROUP BY company_id,idempotency_key HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: allocation idempotency'; END IF;
  SELECT count(*) INTO v FROM (SELECT provider_namespace,provider_event_id FROM eazinvoice_candidate_refund_events WHERE provider_namespace IS NOT NULL AND provider_event_id IS NOT NULL GROUP BY provider_namespace,provider_event_id HAVING count(*)>1) q; IF v<>0 THEN RAISE EXCEPTION 'A2 uniqueness gate failed: provider event'; END IF;
END $$;

-- Catalog enforcement for existing expected-name indexes. A missing proposed
-- index is not an error here; an existing incompatible object is fail-closed.
DO $$
DECLARE r record; actual_cols text[]; actual_pred text; actual_nulls boolean; n bigint;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('eazinvoice_vendor_bills','a2_vendor_bills_company_vendor_number_uq',ARRAY['company_id','vendor_id','vendor_bill_number']::text[],'(vendor_bill_number IS NOT NULL) AND (vendor_bill_number <> '''')'),
    ('eazinvoice_credit_notes','a2_credit_notes_company_number_unconditional_uq',ARRAY['company_id','credit_note_number']::text[],NULL::text),
    ('eazinvoice_vendor_credits','a2_vendor_credits_company_number_unconditional_uq',ARRAY['company_id','vendor_credit_number']::text[],NULL::text),
    ('eazinvoice_candidate_refund_events','a2r_provider_event_namespace_uq',ARRAY['provider_namespace','provider_event_id']::text[],'(provider_namespace IS NOT NULL) AND (provider_event_id IS NOT NULL)')
  ) v(table_name,index_name,expected_cols,expected_pred)
  LOOP
    SELECT count(*) INTO n FROM pg_class i JOIN pg_namespace ns ON ns.oid=i.relnamespace WHERE ns.nspname='public' AND i.relname=r.index_name AND i.relkind='i';
    IF n=1 THEN
      SELECT ARRAY(SELECT a.attname::text FROM pg_index x CROSS JOIN LATERAL unnest(x.indkey) WITH ORDINALITY k(attnum,ord) LEFT JOIN pg_attribute a ON a.attrelid=x.indrelid AND a.attnum=k.attnum WHERE x.indexrelid=(SELECT i.oid FROM pg_class i JOIN pg_namespace ns ON ns.oid=i.relnamespace WHERE ns.nspname='public' AND i.relname=r.index_name AND i.relkind='i') ORDER BY k.ord), pg_get_expr(x.indpred,x.indrelid), x.indnullsnotdistinct INTO actual_cols,actual_pred,actual_nulls FROM pg_index x WHERE x.indexrelid=(SELECT i.oid FROM pg_class i JOIN pg_namespace ns ON ns.oid=i.relnamespace WHERE ns.nspname='public' AND i.relname=r.index_name AND i.relkind='i');
      IF actual_cols IS DISTINCT FROM r.expected_cols OR actual_pred IS DISTINCT FROM r.expected_pred OR actual_nulls IS DISTINCT FROM false THEN RAISE EXCEPTION 'A2 uniqueness catalog gate failed: incompatible existing index %',r.index_name; END IF;
    ELSIF n>1 THEN RAISE EXCEPTION 'A2 uniqueness catalog gate failed: ambiguous index identity %',r.index_name; END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM eazinvoice_vendor_bills WHERE business_id IS NULL OR company_id IS NULL) THEN RAISE EXCEPTION 'A2 uniqueness gate failed: ambiguous vendor bill ownership'; END IF;
  IF EXISTS (SELECT 1 FROM eazinvoice_credit_notes WHERE business_id IS NULL OR company_id IS NULL) THEN RAISE EXCEPTION 'A2 uniqueness gate failed: ambiguous credit note ownership'; END IF;
  IF EXISTS (SELECT 1 FROM eazinvoice_vendor_credits WHERE business_id IS NULL OR company_id IS NULL) THEN RAISE EXCEPTION 'A2 uniqueness gate failed: ambiguous vendor credit ownership'; END IF;
END $$;

COMMIT;
