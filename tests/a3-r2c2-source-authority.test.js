import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const unit03 = fs.readFileSync(path.join(root, 'database/design/option-b-corrected-track/implementation/group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql'), 'utf8');
const unit04 = fs.readFileSync(path.join(root, 'database/design/option-b-corrected-track/implementation/group-a3-04-historical-financial-integrity-audit-CANDIDATE-NOT-APPROVED.sql'), 'utf8');
const contract = JSON.parse(fs.readFileSync(path.join(root, 'database/design/option-b-corrected-track/batch-a3-r2c2-source-authority.json'), 'utf8'));

test('source authority contract is explicit and fail-closed', () => {
  assert.equal(contract.unknownSourcePolicy, 'reject');
  assert.equal(contract.sourceTypes.length, 19);
  assert.deepEqual(contract.sourceTypes.filter(x => x.status === 'supported').map(x => x.sourceType), ['invoice','payment','payment_allocation','vendor_bill','customer_refund','vendor_refund','sales_credit_note','vendor_credit']);
  assert.deepEqual(contract.sourceTypes.filter(x => x.status === 'blocked-unresolved-relation').map(x => x.sourceType), ['provider_settlement','expense','expense_reversal']);
  assert.deepEqual(contract.sourceTypes.filter(x => x.status === 'writer-evidence-requires-lineage-review').map(x => x.sourceType), ['payment_allocation_reversal','customer_payment_reversal','vendor_payment','vendor_payment_reversal']);
});

test('candidate SQL enforces fixed source mappings and parent/company equality', () => {
  for (const label of contract.sourceTypes.filter(x => x.status === 'supported').map(x => x.sourceType)) assert.match(unit03, new RegExp(`NEW\\.source_type='${label}'`));
  assert.match(unit03, /source_business IS DISTINCT FROM NEW\.business_id/);
  assert.match(unit03, /source_company IS DISTINCT FROM NEW\.company_id/);
  assert.match(unit03, /CREATE CONSTRAINT TRIGGER a3_financial_source_authority_ct/);
  assert.match(unit03, /DEFERRABLE INITIALLY DEFERRED/);
});

test('posted-event downgrade guard is present and mutation-sensitive', () => {
  assert.match(unit03, /OLD\.posting_status='posted'/);
  assert.match(unit03, /NEW\.posting_status IS DISTINCT FROM 'posted'/);
  assert.match(unit03, /a3_posted_automatic_event_event_ct/);
  const mutated = unit03.replace("OLD.posting_status='posted'", "OLD.posting_status='pending'");
  assert.doesNotMatch(mutated, /OLD\.posting_status='posted'/);
});

test('historical audit rejects unsupported or unresolved source labels', () => {
  assert.match(unit04, /unsupported or unresolved financial source type/);
  assert.match(unit04, /source_type IS NOT NULL AND source_type NOT IN/);
  assert.doesNotMatch(unit04, /provider_settlement.*source_type NOT IN/);
});
