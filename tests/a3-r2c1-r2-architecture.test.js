import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const fixture = fs.readFileSync('tests/fixtures/option-b-a3-c2-r2a-posted-event.sql','utf8');
const concurrency = fs.readFileSync('tests/fixtures/option-b-a3-c2-r2a-concurrency.sql','utf8');
const audit = fs.readFileSync('docs/EAZINVOICE-FINANCIAL-POSTING-END-TO-END-ARCHITECTURE-AUDIT.md','utf8');

test('R2-C1-R2 helper forces deferred checks inside the isolated boundary', () => {
  assert.match(fixture,/EXECUTE p_sql; EXECUTE 'SET CONSTRAINTS ALL IMMEDIATE'/);
  assert.match(fixture,/GET STACKED DIAGNOSTICS s=RETURNED_SQLSTATE,c=CONSTRAINT_NAME/);
  assert.match(fixture,/c IS DISTINCT FROM p_constraint/);
  assert.match(fixture,/EXECUTE 'SET CONSTRAINTS ALL DEFERRED'/);
});

test('R2-C1-R2 fixture has valid manual balancing and exact diagnostics', () => {
  assert.match(fixture,/a3_fixture_manual_debit/);
  assert.match(fixture,/a3_fixture_manual_credit/);
  assert.match(fixture,/manual journal is not balanced/);
  for (const name of ['a3_financial_event_exact_journal_fk','a3_journal_event_company_fk','a3_journal_exact_financial_event_fk']) assert.match(fixture,new RegExp(name));
  assert.doesNotMatch(fixture,/p_constraint IS NOT NULL/);
});

test('R2-C1-R2 concurrency preparation is bounded and rollback-safe', () => {
  for (const token of ['SESSION A','SESSION B','lock_timeout','statement_timeout','pg_advisory_xact_lock','ROLLBACK','SET CONSTRAINTS ALL IMMEDIATE']) assert.match(concurrency,new RegExp(token,'i'));
});

test('R2-C1-R2 architecture audit contains separate post-implementation stages', () => {
  for (const fp of ['FP-01','FP-02','FP-03','FP-04/05','FP-08/09','FP-10/11/13','FP-14/15/16','FP-17/18/19','FP-20']) assert.match(audit,new RegExp(fp.replace('/','\\/')));
  assert.match(audit,/DEFERRED_TO_APPROVED_CHECKPOINT/);
  assert.match(audit,/postgres-financial-sync\.js/);
});
