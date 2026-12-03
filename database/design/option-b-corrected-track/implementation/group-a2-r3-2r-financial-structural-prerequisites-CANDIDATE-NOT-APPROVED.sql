-- CANDIDATE ONLY; R3.2R structural prerequisites. No numbered migration.
-- Requires historical mapping, candidate creation, catalog compilation and
-- writer compatibility approval before any execution.

-- A1: prepare ownership columns before verification.
ALTER TABLE IF EXISTS eazinvoice_payment_refund_reservations ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE IF EXISTS eazinvoice_candidate_allocation_reversals ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE IF EXISTS eazinvoice_candidate_payment_reversals ADD COLUMN IF NOT EXISTS business_id text;
ALTER TABLE IF EXISTS eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS business_id text;

-- A2/A3: exact catalog gates. These checks intentionally fail closed.
DO $$ DECLARE t text; pk text; cols text[]; BEGIN
  FOREACH t IN ARRAY ARRAY['eazinvoice_payment_refund_reservations','eazinvoice_candidate_allocation_reversals','eazinvoice_candidate_payment_reversals','eazinvoice_candidate_refund_events'] LOOP
    SELECT c.conname, ARRAY(SELECT a.attname FROM pg_attribute a WHERE a.attrelid=c.conrelid AND a.attnum=ANY(c.conkey) ORDER BY array_position(c.conkey,a.attnum)) INTO pk,cols FROM pg_constraint c WHERE c.conrelid=('public.'||t)::regclass AND c.contype='p';
    IF pk IS DISTINCT FROM t||'_pkey' OR cols IS DISTINCT FROM ARRAY['id'] THEN RAISE EXCEPTION 'Exact candidate PK mismatch on %',t; END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_index x WHERE x.indrelid='public.eazinvoice_payment_refund_reservations'::regclass AND x.indisunique AND x.indpred IS NULL AND x.indexprs IS NULL AND x.indkey = ARRAY(SELECT a.attnum FROM pg_attribute a WHERE a.attrelid=x.indrelid AND a.attname IN ('company_id','id','payment_id') ORDER BY array_position(ARRAY['company_id','id','payment_id']::text[],a.attname)) GROUP BY x.indrelid HAVING count(*) > 1) THEN RAISE EXCEPTION 'Duplicate equivalent reservation targets'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class i JOIN pg_index x ON x.indexrelid=i.oid WHERE i.relnamespace='public'::regnamespace AND i.relname='a2_reservations_company_payment_uq' AND x.indrelid='public.eazinvoice_payment_refund_reservations'::regclass AND x.indisunique AND x.indisvalid AND x.indisready AND x.indpred IS NULL AND x.indexprs IS NULL AND x.indnkeyatts=3 AND x.indnatts=3 AND (SELECT array_agg(a.attname ORDER BY k.ord) FROM unnest(x.indkey) WITH ORDINALITY k(attnum,ord) JOIN pg_attribute a ON a.attrelid=x.indrelid AND a.attnum=k.attnum)=ARRAY['company_id','id','payment_id']) THEN RAISE EXCEPTION 'Reservation target is not exact, valid, ready, non-partial and ordered'; END IF;
END $$;

-- A4: explicit targets for exact financial lineage. These are separate from
-- frozen Batch A1 targets and require the referenced tables to exist.
ALTER TABLE eazinvoice_payments ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_payments ADD COLUMN IF NOT EXISTS vendor_id text;
ALTER TABLE eazinvoice_payments ADD COLUMN IF NOT EXISTS customer_id text;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_vendor_refunds ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_payment_reversals ADD COLUMN IF NOT EXISTS payment_direction text;
ALTER TABLE eazinvoice_customer_refunds ADD COLUMN IF NOT EXISTS payment_direction text;
CREATE UNIQUE INDEX IF NOT EXISTS a2r_alloc_company_id_payment_uq ON eazinvoice_payment_allocations(company_id,id,payment_id);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_alloc_company_id_payment_invoice_uq ON eazinvoice_payment_allocations(company_id,id,payment_id,invoice_id);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_payment_company_id_direction_general_uq ON eazinvoice_payments(company_id,id,payment_direction);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_payment_company_id_direction_customer_uq ON eazinvoice_payments(company_id,id,payment_direction,customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS a2r_payment_company_id_direction_uq ON eazinvoice_payments(company_id,id,payment_direction,vendor_bill_id,vendor_id);
ALTER TABLE eazinvoice_payments ADD CONSTRAINT a2r_payment_direction_identity_ck CHECK (
  (payment_direction='vendor' AND vendor_bill_id IS NOT NULL AND vendor_id IS NOT NULL AND customer_id IS NULL)
  OR (payment_direction='customer' AND customer_id IS NOT NULL AND vendor_bill_id IS NULL AND vendor_id IS NULL)
) NOT VALID;
ALTER TABLE eazinvoice_payment_refund_reservations ADD CONSTRAINT a2r_reservation_allocation_payment_fk FOREIGN KEY(company_id,allocation_id,payment_id) REFERENCES eazinvoice_payment_allocations(company_id,id,payment_id) MATCH SIMPLE NOT VALID;
ALTER TABLE eazinvoice_candidate_allocation_reversals ADD CONSTRAINT a2r_allocation_reversal_lineage_fk FOREIGN KEY(company_id,allocation_id,payment_id,invoice_id) REFERENCES eazinvoice_payment_allocations(company_id,id,payment_id,invoice_id) NOT VALID;
ALTER TABLE eazinvoice_candidate_payment_reversals ADD CONSTRAINT a2r_payment_reversal_payment_fk FOREIGN KEY(company_id,payment_id) REFERENCES eazinvoice_payments(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_candidate_refund_events ADD CONSTRAINT a2r_refund_reservation_lineage_fk FOREIGN KEY(company_id,reservation_id,payment_id) REFERENCES eazinvoice_payment_refund_reservations(company_id,id,payment_id) NOT VALID;
ALTER TABLE eazinvoice_candidate_refund_events ADD CONSTRAINT a2r_refund_allocation_lineage_fk FOREIGN KEY(company_id,allocation_id,payment_id) REFERENCES eazinvoice_payment_allocations(company_id,id,payment_id) MATCH SIMPLE NOT VALID;

-- A5: same-row nullness is enforced without an unsafe cross-table CHECK.
ALTER TABLE eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS provider_namespace text;
ALTER TABLE eazinvoice_payment_refund_reservations ADD COLUMN IF NOT EXISTS allocation_present boolean GENERATED ALWAYS AS (allocation_id IS NOT NULL) STORED;
ALTER TABLE eazinvoice_payment_refund_reservations ADD COLUMN IF NOT EXISTS allocation_identity text GENERATED ALWAYS AS (COALESCE(allocation_id,'')) STORED;
ALTER TABLE eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS reservation_allocation_id text;
ALTER TABLE eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS allocation_present boolean GENERATED ALWAYS AS (allocation_id IS NOT NULL) STORED;
ALTER TABLE eazinvoice_candidate_refund_events ADD COLUMN IF NOT EXISTS allocation_identity text GENERATED ALWAYS AS (COALESCE(allocation_id,'')) STORED;
CREATE UNIQUE INDEX IF NOT EXISTS a2r_reservation_exact_identity_uq ON eazinvoice_payment_refund_reservations(company_id,id,payment_id,allocation_present,allocation_identity);
ALTER TABLE eazinvoice_candidate_refund_events ADD CONSTRAINT a2r_refund_exact_reservation_identity_fk FOREIGN KEY(company_id,reservation_id,payment_id,allocation_present,allocation_identity) REFERENCES eazinvoice_payment_refund_reservations(company_id,id,payment_id,allocation_present,allocation_identity) NOT VALID;
ALTER TABLE eazinvoice_candidate_refund_events ADD CONSTRAINT a2r_refund_provider_identity_pair_ck CHECK ((provider_namespace IS NULL AND provider_event_id IS NULL) OR (provider_namespace IS NOT NULL AND provider_namespace <> '' AND provider_event_id IS NOT NULL AND provider_event_id <> ''));

-- B: shared payment direction is explicit, but historical classification remains
-- blocked. Unallocated customer payments remain valid.
ALTER TABLE eazinvoice_payments ADD CONSTRAINT a2r_payment_direction_ck CHECK (payment_direction IS NOT NULL AND payment_direction IN ('customer','vendor')) NOT VALID;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD CONSTRAINT a2r_vendor_reversal_direction_ck CHECK (payment_direction IS NOT NULL AND payment_direction='vendor') NOT VALID;
ALTER TABLE eazinvoice_vendor_refunds ADD CONSTRAINT a2r_vendor_refund_direction_ck CHECK (payment_direction IS NOT NULL AND payment_direction='vendor') NOT VALID;
ALTER TABLE eazinvoice_payment_reversals ADD CONSTRAINT a2r_customer_reversal_direction_ck CHECK (payment_direction IS NOT NULL AND payment_direction='customer') NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2r_customer_refund_direction_ck CHECK (payment_direction IS NOT NULL AND payment_direction='customer') NOT VALID;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD CONSTRAINT a2r_vendor_reversal_payment_fk FOREIGN KEY(company_id,original_payment_id,payment_direction,vendor_bill_id,vendor_id) REFERENCES eazinvoice_payments(company_id,id,payment_direction,vendor_bill_id,vendor_id) NOT VALID;
ALTER TABLE eazinvoice_vendor_refunds ADD CONSTRAINT a2r_vendor_refund_payment_fk FOREIGN KEY(company_id,source_vendor_payment_id,payment_direction,source_vendor_bill_id,vendor_id) REFERENCES eazinvoice_payments(company_id,id,payment_direction,vendor_bill_id,vendor_id) NOT VALID;
ALTER TABLE eazinvoice_payment_reversals ADD CONSTRAINT a2r_customer_reversal_payment_fk FOREIGN KEY(company_id,original_payment_id,payment_direction) REFERENCES eazinvoice_payments(company_id,id,payment_direction) NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2r_customer_refund_payment_fk FOREIGN KEY(company_id,source_payment_id,payment_direction) REFERENCES eazinvoice_payments(company_id,id,payment_direction) NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2r_customer_refund_customer_payment_fk FOREIGN KEY(company_id,source_payment_id,payment_direction,customer_id) REFERENCES eazinvoice_payments(company_id,id,payment_direction,customer_id) NOT VALID;
ALTER TABLE eazinvoice_vendor_payment_reversals ADD CONSTRAINT a2r_vendor_reversal_companions_ck CHECK (original_payment_id IS NULL OR (payment_direction IS NOT NULL AND vendor_bill_id IS NOT NULL AND vendor_id IS NOT NULL)) NOT VALID;
ALTER TABLE eazinvoice_vendor_refunds ADD CONSTRAINT a2r_vendor_refund_companions_ck CHECK (source_vendor_payment_id IS NULL OR (payment_direction IS NOT NULL AND source_vendor_bill_id IS NOT NULL AND vendor_id IS NOT NULL)) NOT VALID;
ALTER TABLE eazinvoice_customer_refunds ADD CONSTRAINT a2r_customer_refund_companions_ck CHECK (source_payment_id IS NULL OR (payment_direction IS NOT NULL AND customer_id IS NOT NULL)) NOT VALID;
ALTER TABLE eazinvoice_payment_reversals ADD COLUMN IF NOT EXISTS customer_id text;
ALTER TABLE eazinvoice_payment_reversals ADD CONSTRAINT a2r_customer_reversal_customer_payment_fk FOREIGN KEY(company_id,original_payment_id,payment_direction,customer_id) REFERENCES eazinvoice_payments(company_id,id,payment_direction,customer_id) NOT VALID;
ALTER TABLE eazinvoice_payment_reversals ADD CONSTRAINT a2r_customer_reversal_customer_id_ck CHECK (payment_direction <> 'customer' OR customer_id IS NOT NULL) NOT VALID;

-- C: provider namespace is explicit and provider-less/manual events remain valid.
CREATE UNIQUE INDEX IF NOT EXISTS a2r_provider_event_namespace_uq ON eazinvoice_candidate_refund_events(provider_namespace,provider_event_id) WHERE provider_namespace IS NOT NULL AND provider_event_id IS NOT NULL;

-- Candidate-only responsibility: historical rows remain authoritative for their
-- existing movements; candidate rows are lifecycle/supporting records only.
