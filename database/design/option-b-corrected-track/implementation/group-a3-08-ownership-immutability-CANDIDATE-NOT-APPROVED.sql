-- Batch A3 Unit 08: ownership immutability contract; trigger activation is not included.
BEGIN READ ONLY;
SELECT 'company_id' AS immutable_attribute,'ledger_accounts,ledger_transactions,ledger_entries,journal_entries,journal_lines,financial_events' AS resources,
       'authorized corrective entries may change lineage, never canonical ownership' AS contract;
COMMIT;

-- Candidate definitions only; activation is intentionally absent.
CREATE OR REPLACE FUNCTION eazinvoice_a3_reject_company_reassignment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND NEW.company_id IS DISTINCT FROM OLD.company_id THEN RAISE EXCEPTION 'A3 ownership is immutable: %',TG_TABLE_NAME; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a3_ledger_accounts_company_immutable BEFORE UPDATE ON eazinvoice_ledger_accounts FOR EACH ROW EXECUTE FUNCTION eazinvoice_a3_reject_company_reassignment();
CREATE TRIGGER a3_ledger_transactions_company_immutable BEFORE UPDATE ON eazinvoice_ledger_transactions FOR EACH ROW EXECUTE FUNCTION eazinvoice_a3_reject_company_reassignment();
CREATE TRIGGER a3_ledger_entries_company_immutable BEFORE UPDATE ON eazinvoice_ledger_entries FOR EACH ROW EXECUTE FUNCTION eazinvoice_a3_reject_company_reassignment();
CREATE TRIGGER a3_journal_entries_company_immutable BEFORE UPDATE ON eazinvoice_journal_entries FOR EACH ROW EXECUTE FUNCTION eazinvoice_a3_reject_company_reassignment();
CREATE TRIGGER a3_journal_lines_company_immutable BEFORE UPDATE ON eazinvoice_journal_lines FOR EACH ROW EXECUTE FUNCTION eazinvoice_a3_reject_company_reassignment();
CREATE TRIGGER a3_financial_events_company_immutable BEFORE UPDATE ON eazinvoice_financial_events FOR EACH ROW EXECUTE FUNCTION eazinvoice_a3_reject_company_reassignment();
