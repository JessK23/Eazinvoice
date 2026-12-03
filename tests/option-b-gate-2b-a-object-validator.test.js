import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { validateBatchA1, resources } from '../scripts/option-b-batch-a1-object-validator.mjs';

const root = process.cwd();
test('Batch A1 object validator accepts the corrected source candidate', () => {
  const result = validateBatchA1({ root });
  assert.equal(result.ok, true, result.errors.join('\n'));
  assert.equal(result.required, 8);
  assert.equal(result.implemented, 8);
});

test('Batch A1 object validator rejects a missing exact composite FK', () => {
  const p = 'database/design/option-b-corrected-track/implementation/group-a1-03-ownership-financial-constraints-CANDIDATE-NOT-APPROVED.sql';
  const original = fs.readFileSync(path.join(root, p), 'utf8');
  const files = new Map([[p, original.replace('a1_allocation_payment_company_fk', 'removed_fk')]]);
  const result = validateBatchA1({ root, files });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('\n'), /a1_allocation_payment_company_fk/);
});

test('Batch A1 validator has exactly eight independent resources', () => assert.equal(Object.keys(resources).length, 8));
