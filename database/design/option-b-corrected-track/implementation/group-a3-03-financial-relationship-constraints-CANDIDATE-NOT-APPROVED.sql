-- Batch A3 Unit 03: candidate relationship inventory; no ALTER is executed.
BEGIN READ ONLY;
SELECT * FROM (VALUES
 ('ledger_entries.transaction_id','eazinvoice_ledger_transactions','same company'),
 ('ledger_entries.account_id','eazinvoice_ledger_accounts','same company'),
 ('journal_lines.journal_id','eazinvoice_journal_entries','same company'),
 ('journal_lines.account_id','eazinvoice_ledger_accounts','same company'),
 ('journal_entries.financial_event_id','eazinvoice_financial_events','same company')
) v(reference_name,target_relation,requirement);
COMMIT;

-- Candidate-only staged constraints; do not execute until audit and catalog gates pass.
ALTER TABLE eazinvoice_ledger_entries ADD CONSTRAINT a3_ledger_entry_transaction_company_fk FOREIGN KEY(company_id,transaction_id) REFERENCES eazinvoice_ledger_transactions(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_ledger_entries ADD CONSTRAINT a3_ledger_entry_account_company_fk FOREIGN KEY(company_id,account_id) REFERENCES eazinvoice_ledger_accounts(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_journal_lines ADD CONSTRAINT a3_journal_line_entry_company_fk FOREIGN KEY(company_id,journal_id) REFERENCES eazinvoice_journal_entries(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_journal_lines ADD CONSTRAINT a3_journal_line_account_company_fk FOREIGN KEY(company_id,account_id) REFERENCES eazinvoice_ledger_accounts(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_journal_entries ADD CONSTRAINT a3_journal_event_company_fk FOREIGN KEY(company_id,financial_event_id) REFERENCES eazinvoice_financial_events(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_financial_events ADD CONSTRAINT a3_financial_event_journal_company_fk FOREIGN KEY(company_id,journal_id) REFERENCES eazinvoice_journal_entries(company_id,id) NOT VALID;
ALTER TABLE eazinvoice_financial_events ADD CONSTRAINT a3_financial_event_exact_journal_fk FOREIGN KEY(company_id,journal_id,id) REFERENCES eazinvoice_journal_entries(company_id,id,financial_event_id) DEFERRABLE INITIALLY DEFERRED NOT VALID;
ALTER TABLE eazinvoice_journal_entries ADD CONSTRAINT a3_journal_exact_financial_event_fk FOREIGN KEY(company_id,financial_event_id,id) REFERENCES eazinvoice_financial_events(company_id,id,journal_id) DEFERRABLE INITIALLY DEFERRED NOT VALID;

-- Candidate-only cross-row enforcement for posted automatic events. The deferred
-- constraint trigger is attached to both sides so later status/reference changes
-- cannot leave a posted automatic event incomplete.
CREATE OR REPLACE FUNCTION a3_check_posted_automatic_event() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE e record; j record;
BEGIN
  IF TG_TABLE_NAME = 'eazinvoice_financial_events' THEN
    SELECT * INTO e FROM eazinvoice_financial_events WHERE id=NEW.id AND company_id=NEW.company_id;
    IF TG_OP='UPDATE' AND OLD.posting_status='posted' AND NEW.posting_status IS DISTINCT FROM 'posted' AND OLD.journal_id IS NOT NULL THEN
      SELECT * INTO j FROM eazinvoice_journal_entries WHERE id=OLD.journal_id AND company_id=OLD.company_id FOR UPDATE;
      IF j.automatic IS TRUE AND j.status='posted' THEN
        RAISE EXCEPTION USING ERRCODE='23514', CONSTRAINT='a3_posted_automatic_event_event_ct', MESSAGE='posted automatic journal cannot outlive its posted event';
      END IF;
    END IF;
    IF e.posting_status='posted' THEN
      IF e.journal_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514', CONSTRAINT='a3_posted_automatic_event_event_ct', MESSAGE='posted financial event requires a journal'; END IF;
      PERFORM pg_advisory_xact_lock(hashtextextended(e.company_id||':'||e.id||':'||e.journal_id,0));
      SELECT * INTO j FROM eazinvoice_journal_entries WHERE id=e.journal_id AND company_id=e.company_id FOR UPDATE;
      IF j.id IS NULL OR j.financial_event_id IS DISTINCT FROM e.id OR j.automatic IS NOT TRUE OR j.status IS DISTINCT FROM 'posted' THEN
        RAISE EXCEPTION USING ERRCODE='23514', CONSTRAINT='a3_posted_automatic_event_event_ct', MESSAGE='posted automatic event is not exactly and completely journaled';
      END IF;
    END IF;
  ELSE
    SELECT * INTO j FROM eazinvoice_journal_entries WHERE id=NEW.id AND company_id=NEW.company_id;
    -- Validate a linked posted event even when the journal is being downgraded
    -- or its automatic flag is removed; status predicates alone are bypassable.
    IF j.financial_event_id IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(j.company_id||':'||j.financial_event_id||':'||j.id,0));
      SELECT * INTO e FROM eazinvoice_financial_events WHERE id=j.financial_event_id AND company_id=j.company_id FOR UPDATE;
      IF e.posting_status='posted' AND (j.automatic IS DISTINCT FROM TRUE OR j.status IS DISTINCT FROM 'posted' OR e.journal_id IS DISTINCT FROM j.id) THEN
        RAISE EXCEPTION USING ERRCODE='23514', CONSTRAINT='a3_posted_automatic_event_journal_ct', MESSAGE='posted event journal status or automatic classification is incompatible';
      END IF;
      IF j.automatic IS TRUE AND j.status='posted' AND (e.id IS NULL OR e.journal_id IS DISTINCT FROM j.id OR e.posting_status IS DISTINCT FROM 'posted') THEN
        RAISE EXCEPTION USING ERRCODE='23514', CONSTRAINT='a3_posted_automatic_event_journal_ct', MESSAGE='posted automatic journal lacks exact posted event reciprocity';
      END IF;
    ELSIF j.automatic IS TRUE AND j.status='posted' THEN
      RAISE EXCEPTION USING ERRCODE='23514', CONSTRAINT='a3_posted_automatic_event_journal_ct', MESSAGE='posted automatic journal requires a financial event';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER a3_posted_automatic_event_event_ct
AFTER INSERT OR UPDATE ON eazinvoice_financial_events
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION a3_check_posted_automatic_event();
CREATE CONSTRAINT TRIGGER a3_posted_automatic_event_journal_ct
AFTER INSERT OR UPDATE ON eazinvoice_journal_entries
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION a3_check_posted_automatic_event();

-- Candidate-only source authority. Relation names are fixed in source; no
-- user-supplied identifier is interpolated. Unresolved source labels fail
-- closed until their authoritative relation is established.
CREATE OR REPLACE FUNCTION a3_validate_financial_source_authority() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE found_source boolean := false; source_business text; source_company text;
BEGIN
  IF NEW.source_type IN ('manual','opening','closing','corrective') THEN RETURN NEW; END IF;
  IF NEW.source_type='invoice' THEN SELECT i.business_id,i.company_id INTO source_business,source_company FROM eazinvoice_invoices i WHERE i.id=NEW.source_id;
  ELSIF NEW.source_type='payment' THEN SELECT p.business_id,p.company_id INTO source_business,source_company FROM eazinvoice_payments p WHERE p.id=NEW.source_id;
  ELSIF NEW.source_type='payment_allocation' THEN SELECT a.business_id,a.company_id INTO source_business,source_company FROM eazinvoice_payment_allocations a WHERE a.id=NEW.source_id;
  ELSIF NEW.source_type='vendor_bill' THEN SELECT b.business_id,b.company_id INTO source_business,source_company FROM eazinvoice_vendor_bills b WHERE b.id=NEW.source_id;
  ELSIF NEW.source_type='customer_refund' THEN SELECT r.business_id,r.company_id INTO source_business,source_company FROM eazinvoice_customer_refunds r WHERE r.id=NEW.source_id;
  ELSIF NEW.source_type='vendor_refund' THEN SELECT r.business_id,r.company_id INTO source_business,source_company FROM eazinvoice_vendor_refunds r WHERE r.id=NEW.source_id;
  ELSIF NEW.source_type='sales_credit_note' THEN SELECT c.business_id,c.company_id INTO source_business,source_company FROM eazinvoice_credit_notes c WHERE c.id=NEW.source_id;
  ELSIF NEW.source_type='vendor_credit' THEN SELECT c.business_id,c.company_id INTO source_business,source_company FROM eazinvoice_vendor_credits c WHERE c.id=NEW.source_id;
  ELSE RAISE EXCEPTION 'A3 source authority rejected: unresolved source type %',NEW.source_type USING ERRCODE='23514',CONSTRAINT='a3_financial_source_authority_ct';
  END IF;
  IF source_business IS NULL OR source_company IS NULL THEN RAISE EXCEPTION 'A3 source authority rejected: missing or unowned source %/%',NEW.source_type,NEW.source_id USING ERRCODE='23503',CONSTRAINT='a3_financial_source_authority_ct'; END IF;
  IF source_business IS DISTINCT FROM NEW.business_id OR source_company IS DISTINCT FROM NEW.company_id THEN RAISE EXCEPTION 'A3 source authority rejected: cross-company or parent mismatch %/%',NEW.source_type,NEW.source_id USING ERRCODE='23514',CONSTRAINT='a3_financial_source_authority_ct'; END IF;
  RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER a3_financial_source_authority_ct
AFTER INSERT OR UPDATE OF source_type,source_id,business_id,company_id ON eazinvoice_financial_events
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION a3_validate_financial_source_authority();
