import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const unit09 = read('database/design/option-b-corrected-track/implementation/group-a2-09r2-financial-candidate-preparation-CANDIDATE-NOT-APPROVED.sql');

test('R3.2R uses the amended Unit09 candidate and exact ordered primary keys', () => {
  assert.match(unit09, /a\.attname FROM pg_constraint/);
  assert.match(unit09, /array_position\(pc\.conkey,a\.attnum\)/);
  assert.match(unit09, /expected := ARRAY\['id'\]/);
  assert.match(unit09, /business_id/);
});

test('R3.2R retains nullable allocation lineage as a deferred checked boundary', () => {
  assert.match(unit09, /allocation_id remains nullable/);
  assert.match(unit09, /one-sided NULL lineage/);
});

test('R3.2R does not authorize provider-wide identity or financial mutator behavior', () => {
  assert.match(unit09, /Provider namespace is intentionally unresolved/);
  assert.match(unit09, /company-local provider_event_id is not accepted/);
  assert.match(unit09, /CANDIDATE ONLY/);
});
