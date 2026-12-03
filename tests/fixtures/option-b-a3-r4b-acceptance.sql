-- R4-B nonexecuted PostgreSQL 17 candidate fixture; disposable target only.
BEGIN;
SET LOCAL statement_timeout='10s';
INSERT INTO eazinvoice_companies(id,business_id,name) VALUES ('r4b-company-a','r4b-business','Company A'),('r4b-company-b','r4b-business','Company B');
INSERT INTO eazinvoice_ledger_accounts(id,company_id,account_code,account_name,account_type,normal_balance) VALUES ('r4b-account-a','r4b-company-a','1001','Cash','asset','debit'),('r4b-account-b','r4b-company-b','1001','Cash','asset','debit');
DO $$ BEGIN
  BEGIN
    INSERT INTO eazinvoice_ledger_accounts(id,company_id,account_code,account_name,account_type,normal_balance) VALUES ('r4b-duplicate','r4b-company-a','1001','Duplicate','asset','debit');
    RAISE EXCEPTION 'expected same-company account duplicate rejection was not raised';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END $$;
INSERT INTO eazinvoice_financial_events(id,business_id,company_id,event_type,source_type,source_id,source_status,event_timestamp,posting_status,idempotency_key) VALUES ('r4b-event','r4b-business','r4b-company-a','invoice','invoice','r4b-invoice','posted',now(),'pending','r4b-idempotency');
INSERT INTO eazinvoice_journal_entries(id,business_id,company_id,event_type,financial_event_id,source_type,source_id,posting_rule,posting_rule_version,automatic,immutable) VALUES ('r4b-journal','r4b-business','r4b-company-a','invoice','r4b-event','invoice','r4b-invoice','r4b','1',true,false);
DO $$ DECLARE state text;
BEGIN
  BEGIN
    INSERT INTO eazinvoice_ledger_entries(id,company_id,transaction_id,account_id) VALUES ('r4b-cross-company','r4b-company-b','r4b-transaction','r4b-account-a');
  EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS state=RETURNED_SQLSTATE; IF state <> '23503' THEN RAISE; END IF; RETURN;
  END;
  RAISE EXCEPTION 'expected cross-company relationship rejection was not raised';
END $$;
ROLLBACK;
