-- Structural concurrency acceptance harness. NON-EXECUTABLE BY DEFAULT.
-- Run only with two psql sessions against a disposable target after the
-- target-schema fixture has committed its prerequisite rows.
-- SESSION A
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='5s';
SELECT pg_advisory_xact_lock(hashtextextended('a3_fixture_company_a:a3_fixture_event:a3_fixture_journal',0));
UPDATE eazinvoice_financial_events SET posting_status='posted',journal_id='a3_fixture_journal' WHERE id='a3_fixture_event';
-- Signal SESSION B after this statement; keep the transaction open.
-- SESSION B attempts the conflicting journal operation.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='5s';
SELECT pg_advisory_xact_lock(hashtextextended('a3_fixture_company_a:a3_fixture_event:a3_fixture_journal',0));
UPDATE eazinvoice_journal_entries SET status='draft' WHERE id='a3_fixture_journal';
-- Expected: bounded wait or deterministic constraint failure; never an
-- inconsistent committed posted-event/draft-journal state.
ROLLBACK;
-- Resume SESSION A, complete the valid state and force deferred checks.
UPDATE eazinvoice_journal_entries SET status='posted' WHERE id='a3_fixture_journal';
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;
-- Record both SQLSTATEs, constraint names, wait outcomes and final identity.
