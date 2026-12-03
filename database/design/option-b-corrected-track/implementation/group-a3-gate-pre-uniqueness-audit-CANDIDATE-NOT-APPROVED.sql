-- Supplemental A3 gate: bounded pre-uniqueness audit contract.
-- Candidate precondition gate: all checks fail closed before candidate uniqueness.
DO $$ DECLARE n bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM eazinvoice_ledger_accounts WHERE company_id IS NULL) THEN RAISE EXCEPTION 'A3 pre-uniqueness ownership gate failed: ledger account without company'; END IF;
  SELECT count(*) INTO n FROM (SELECT company_id,account_code FROM eazinvoice_ledger_accounts WHERE account_code IS NOT NULL GROUP BY company_id,account_code HAVING count(*)>1) q; IF n<>0 THEN RAISE EXCEPTION 'A3 pre-uniqueness gate failed: duplicate account code'; END IF;
  SELECT count(*) INTO n FROM (SELECT business_id,idempotency_key FROM eazinvoice_financial_events WHERE idempotency_key IS NOT NULL AND idempotency_key<>'' GROUP BY business_id,idempotency_key HAVING count(*)>1) q; IF n<>0 THEN RAISE EXCEPTION 'A3 pre-uniqueness gate failed: duplicate financial idempotency key'; END IF;
  SELECT count(*) INTO n FROM (SELECT business_id,financial_event_id FROM eazinvoice_journal_entries WHERE financial_event_id IS NOT NULL AND financial_event_id<>'' GROUP BY business_id,financial_event_id HAVING count(*)>1) q; IF n<>0 THEN RAISE EXCEPTION 'A3 pre-uniqueness gate failed: duplicate journal financial event'; END IF;
END $$;
