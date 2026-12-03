-- C1 nonexecuted PostgreSQL 17 foundation fixture; disposable target only.
BEGIN;
SET LOCAL statement_timeout='10s';
INSERT INTO eazinvoice_users(id,email) VALUES ('c1-user','c1@example.invalid');
INSERT INTO eazinvoice_businesses(id,owner_user_id,name) VALUES ('c1-business','c1-user','C1 Business');
INSERT INTO eazinvoice_users(id,email) VALUES ('c1-other-user','c1-other@example.invalid');
INSERT INTO eazinvoice_businesses(id,owner_user_id,name) VALUES ('c1-other-business','c1-other-user','Other Business');
INSERT INTO eazinvoice_companies(id,business_id,created_by_user_id,registration_category,is_main,legal_name) VALUES ('c1-company-a','c1-business','c1-user','company',true,'C1 Company A'),('c1-company-b','c1-business','c1-user','company',false,'C1 Company B');
INSERT INTO eazinvoice_ledger_accounts(id,company_id,account_code,account_name,account_type,normal_balance) VALUES ('c1-account-a','c1-company-a','1001','Cash','asset','debit'),('c1-account-b','c1-company-b','1001','Cash','asset','debit');
DO $$ DECLARE state text; constraint_name text;
BEGIN
  BEGIN INSERT INTO eazinvoice_ledger_accounts(id,company_id,account_code,account_name,account_type,normal_balance) VALUES ('c1-duplicate','c1-company-a','1001','Duplicate','asset','debit'); RAISE EXCEPTION 'expected duplicate rejection missing'; EXCEPTION WHEN unique_violation THEN GET STACKED DIAGNOSTICS state=RETURNED_SQLSTATE, constraint_name=CONSTRAINT_NAME; IF state<>'23505' OR constraint_name NOT IN ('eazinvoice_ledger_accounts_scope_code_idx','a3_ledger_accounts_company_code_uq') THEN RAISE; END IF; END;
END $$;
DO $$ DECLARE state text;
BEGIN
  BEGIN INSERT INTO eazinvoice_ledger_accounts(id,company_id,account_code,account_name,account_type,normal_balance) VALUES ('c1-missing-company','c1-missing','1002','Missing','asset','debit'); EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS state=RETURNED_SQLSTATE; IF state<>'23503' THEN RAISE; END IF; RETURN; END;
  RAISE EXCEPTION 'expected missing canonical company rejection missing';
END $$;
DO $$ DECLARE state text; constraint_name text;
BEGIN
  BEGIN INSERT INTO eazinvoice_ledger_accounts(id,company_id,account_code,account_name,account_type,normal_balance,business_id) VALUES ('c1-contradictory','c1-company-a','1003','Contradictory','asset','debit','c1-other-business'); RAISE EXCEPTION 'expected company/business contradiction rejection missing'; EXCEPTION WHEN foreign_key_violation THEN GET STACKED DIAGNOSTICS state=RETURNED_SQLSTATE, constraint_name=CONSTRAINT_NAME; IF state<>'23503' OR constraint_name<>'a3_ledger_accounts_company_business_fk' THEN RAISE; END IF; END;
END $$;
ROLLBACK;
