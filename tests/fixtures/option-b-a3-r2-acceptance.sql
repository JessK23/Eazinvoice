-- Nonexecuted PostgreSQL 17 acceptance fixture; disposable target only.
BEGIN;
SET LOCAL statement_timeout='10s';
-- These IDs are intentionally synthetic and isolated to this transaction.
INSERT INTO eazinvoice_companies(id,business_id,name) VALUES ('a3-company-a','a3-business','A3 Company A');
INSERT INTO eazinvoice_companies(id,business_id,name) VALUES ('a3-company-b','a3-business','A3 Company B');
INSERT INTO eazinvoice_ledger_accounts(id,company_id,account_code,name) VALUES ('a3-account-a','a3-company-a','A3-100','A3 Cash');
DO $$ BEGIN
  BEGIN
    INSERT INTO eazinvoice_ledger_accounts(id,company_id,account_code,name) VALUES ('a3-account-bad','a3-company-b','A3-100','Bad cross-company duplicate');
    RAISE EXCEPTION 'expected company-scoped uniqueness rejection was not raised';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END $$;
DO $$ DECLARE state text;
BEGIN
  BEGIN
    INSERT INTO eazinvoice_ledger_entries(id,company_id,account_id) VALUES ('a3-entry-bad','a3-company-b','a3-account-a');
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS state = RETURNED_SQLSTATE;
    IF state <> '23503' THEN RAISE; END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'expected cross-company foreign-key rejection was not raised';
END $$;
DO $$ BEGIN
  BEGIN
    INSERT INTO eazinvoice_financial_events(id,business_id,company_id,source_type,source_id,idempotency_key) VALUES ('a3-event-bad','a3-business','a3-company-b','unsupported','missing','a3-bad');
    RAISE EXCEPTION 'expected source-authority rejection was not raised';
  EXCEPTION WHEN check_violation OR foreign_key_violation THEN NULL;
  END;
END $$;
ROLLBACK;
