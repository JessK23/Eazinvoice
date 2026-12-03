-- Candidate target-schema fixture. NON-EXECUTABLE BY DEFAULT. Run only after
-- canonical company schema and A3 Units 01-03 are approved on an isolated target.
BEGIN;
SET LOCAL statement_timeout='5s';
SET CONSTRAINTS ALL DEFERRED;

DO $$ BEGIN
 IF to_regclass('public.eazinvoice_companies') IS NULL OR to_regclass('public.eazinvoice_financial_events') IS NULL
 OR to_regclass('public.eazinvoice_journal_entries') IS NULL OR to_regclass('public.eazinvoice_journal_lines') IS NULL
 OR to_regclass('public.eazinvoice_ledger_accounts') IS NULL
 THEN RAISE EXCEPTION 'fixture prerequisite missing: target A3 schema'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='a3_financial_event_exact_journal_fk')
 OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='a3_journal_exact_financial_event_fk')
 THEN RAISE EXCEPTION 'fixture prerequisite missing: exact reciprocal constraints'; END IF;
END $$;

-- Synthetic prerequisite identities. No conflict suppression is allowed.
INSERT INTO eazinvoice_users(id,email,name,account_status) VALUES ('a3_fixture_user','a3-fixture@example.invalid','A3 fixture user','active');
INSERT INTO eazinvoice_businesses(id,owner_user_id,name,status) VALUES ('a3_fixture_business','a3_fixture_user','A3 fixture business','active');
INSERT INTO eazinvoice_companies(id,business_id,created_by_user_id,registration_category,is_main,legal_name,display_name,lifecycle_status) VALUES
 ('a3_fixture_company_a','a3_fixture_business','a3_fixture_user','company',true,'A3 Company A','A3 A','active'),
 ('a3_fixture_company_b','a3_fixture_business','a3_fixture_user','company',false,'A3 Company B','A3 B','active');
INSERT INTO eazinvoice_ledger_accounts(id,owner_user_id,company_id,business_id,account_code,account_name,account_type,normal_balance) VALUES
 ('a3_fixture_account_a_debit','a3_fixture_user','a3_fixture_company_a','a3_fixture_business','A3-DR','A3 debit','asset','debit'),
 ('a3_fixture_account_a_credit','a3_fixture_user','a3_fixture_company_a','a3_fixture_business','A3-CR','A3 credit','income','credit'),
 ('a3_fixture_account_b_debit','a3_fixture_user','a3_fixture_company_b','a3_fixture_business','A3-DR','A3 debit B','asset','debit'),
 ('a3_fixture_account_b_credit','a3_fixture_user','a3_fixture_company_b','a3_fixture_business','A3-CR','A3 credit B','income','credit');

-- Positive pending event and valid event-first posting.
INSERT INTO eazinvoice_financial_events(id,business_id,company_id,event_type,source_type,source_id,source_status,posting_status,idempotency_key) VALUES
 ('a3_fixture_pending','a3_fixture_business','a3_fixture_company_a','fixture','manual','a3_fixture_pending','ready','pending','a3_fixture_pending'),
 ('a3_fixture_event','a3_fixture_business','a3_fixture_company_a','fixture','manual','a3_fixture_event','ready','pending','a3_fixture_event');
INSERT INTO eazinvoice_journal_entries(id,business_id,company_id,owner_user_id,financial_event_id,automatic,immutable,status,currency,total_debit,total_credit)
VALUES ('a3_fixture_journal','a3_fixture_business','a3_fixture_company_a','a3_fixture_user','a3_fixture_event',true,true,'draft','INR',100,100);
INSERT INTO eazinvoice_journal_lines(id,journal_id,owner_user_id,company_id,business_id,account_id,line_index,debit,credit,currency) VALUES
 ('a3_fixture_line_debit','a3_fixture_journal','a3_fixture_user','a3_fixture_company_a','a3_fixture_business','a3_fixture_account_a_debit',1,100,0,'INR'),
 ('a3_fixture_line_credit','a3_fixture_journal','a3_fixture_user','a3_fixture_company_a','a3_fixture_business','a3_fixture_account_a_credit',2,0,100,'INR');
UPDATE eazinvoice_financial_events SET journal_id='a3_fixture_journal',posting_status='posted',posted_at=now() WHERE id='a3_fixture_event';
UPDATE eazinvoice_journal_entries SET status='posted' WHERE id='a3_fixture_journal';
SET CONSTRAINTS ALL IMMEDIATE;
DO $$ DECLARE ok boolean; BEGIN SELECT e.journal_id='a3_fixture_journal' AND j.financial_event_id='a3_fixture_event' INTO ok FROM eazinvoice_financial_events e JOIN eazinvoice_journal_entries j ON j.id=e.journal_id WHERE e.id='a3_fixture_event'; IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'unexpected reciprocal success state'; END IF; END $$;
SET CONSTRAINTS ALL DEFERRED;

-- Positive manual journal without a financial event.
INSERT INTO eazinvoice_journal_entries(id,business_id,company_id,owner_user_id,automatic,immutable,status,currency,total_debit,total_credit)
VALUES ('a3_fixture_manual','a3_fixture_business','a3_fixture_company_a','a3_fixture_user',false,false,'posted','INR',25,25);
INSERT INTO eazinvoice_journal_lines(id,journal_id,owner_user_id,company_id,business_id,account_id,line_index,debit,credit,currency) VALUES
 ('a3_fixture_manual_debit','a3_fixture_manual','a3_fixture_user','a3_fixture_company_a','a3_fixture_business','a3_fixture_account_a_debit',1,25,0,'INR'),
 ('a3_fixture_manual_credit','a3_fixture_manual','a3_fixture_user','a3_fixture_company_a','a3_fixture_business','a3_fixture_account_a_credit',2,0,25,'INR');
DO $$ DECLARE d numeric; c numeric; BEGIN SELECT coalesce(sum(debit),0),coalesce(sum(credit),0) INTO d,c FROM eazinvoice_journal_lines WHERE journal_id='a3_fixture_manual'; IF d<>25 OR c<>25 THEN RAISE EXCEPTION 'manual journal is not balanced'; END IF; END $$;

CREATE OR REPLACE FUNCTION pg_temp.a3_expect_failure(p_sql text,p_state text,p_constraint text) RETURNS void LANGUAGE plpgsql AS $$ DECLARE s text; c text; BEGIN
 BEGIN EXECUTE p_sql; EXECUTE 'SET CONSTRAINTS ALL IMMEDIATE'; RAISE EXCEPTION 'unexpected success'; EXCEPTION WHEN others THEN GET STACKED DIAGNOSTICS s=RETURNED_SQLSTATE,c=CONSTRAINT_NAME; IF s IS DISTINCT FROM p_state OR c IS DISTINCT FROM p_constraint THEN RAISE EXCEPTION 'unexpected failure state %, constraint %',s,c; END IF; END;
 EXECUTE 'SET CONSTRAINTS ALL DEFERRED';
END $$;

-- Isolated negative cases with exact expected diagnostics.
SELECT pg_temp.a3_expect_failure($q$UPDATE eazinvoice_financial_events SET posting_status='posted',journal_id=NULL WHERE id='a3_fixture_pending'$q$,'23514','a3_posted_automatic_event_event_ct');
SELECT pg_temp.a3_expect_failure($q$INSERT INTO eazinvoice_journal_entries(id,business_id,company_id,owner_user_id,financial_event_id,automatic,status) VALUES ('a3_fixture_auto_missing','a3_fixture_business','a3_fixture_company_a','a3_fixture_user',NULL,true,'posted')$q$,'23514','a3_posted_automatic_event_journal_ct');
SELECT pg_temp.a3_expect_failure($q$UPDATE eazinvoice_financial_events SET journal_id='a3_fixture_manual' WHERE id='a3_fixture_event'$q$,'23503','a3_financial_event_exact_journal_fk');
SELECT pg_temp.a3_expect_failure($q$INSERT INTO eazinvoice_journal_entries(id,business_id,company_id,owner_user_id,financial_event_id,automatic,status) VALUES ('a3_fixture_cross','a3_fixture_business','a3_fixture_company_b','a3_fixture_user','a3_fixture_event',true,'posted')$q$,'23503','a3_journal_event_company_fk');
SELECT pg_temp.a3_expect_failure($q$UPDATE eazinvoice_journal_entries SET status='draft' WHERE id='a3_fixture_journal'$q$,'23514','a3_posted_automatic_event_journal_ct');
SELECT pg_temp.a3_expect_failure($q$UPDATE eazinvoice_journal_entries SET automatic=false WHERE id='a3_fixture_journal'$q$,'23514','a3_posted_automatic_event_journal_ct');
SELECT pg_temp.a3_expect_failure($q$UPDATE eazinvoice_financial_events SET journal_id=NULL WHERE id='a3_fixture_event'$q$,'23514','a3_posted_automatic_event_event_ct');

SAVEPOINT a3_missing_reference;
INSERT INTO eazinvoice_journal_entries(id,business_id,company_id,owner_user_id,financial_event_id,automatic,status) VALUES ('a3_fixture_missing_event','a3_fixture_business','a3_fixture_company_a','a3_fixture_user','a3_fixture_no_event',true,'draft');
SELECT pg_temp.a3_expect_failure('SET CONSTRAINTS ALL IMMEDIATE','23503','a3_journal_exact_financial_event_fk');
ROLLBACK TO SAVEPOINT a3_missing_reference;
ROLLBACK;
