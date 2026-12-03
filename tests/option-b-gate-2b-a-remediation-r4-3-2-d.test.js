import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const impl = path.join(root, 'database/design/option-b-corrected-track/implementation');
const read = name => fs.readFileSync(path.join(impl, name), 'utf8');

test('ownership compatibility candidate is explicitly non-approved and locked', () => {
  const sql = read('canonical-ownership-compatibility-CANDIDATE-NOT-APPROVED.sql');
  assert.match(sql, /CANDIDATE ONLY/);
  assert.match(sql, /activation_state text NOT NULL DEFAULT 'locked'/);
  assert.doesNotMatch(sql, /UPDATE\s+eazinvoice_(invoices|payments|customers|vendors)/i);
  assert.doesNotMatch(sql, /DROP\s+TABLE/i);
});

test('ownership candidate preserves independent business and company identities', () => {
  const sql = read('canonical-ownership-compatibility-CANDIDATE-NOT-APPROVED.sql');
  assert.match(sql, /required_company_column/);
  assert.match(sql, /required_business_column/);
  assert.match(sql, /company_id/);
  assert.match(sql, /business_id/);
  assert.doesNotMatch(sql, /company_id\s*=\s*business_id/i);
});

test('historical audit is read-only and includes cross-company and missing-owner checks', () => {
  const sql = read('historical-company-ownership-audit-CANDIDATE-NOT-APPROVED.sql');
  const executable = sql.replace(/--.*$/gm, '');
  assert.match(executable, /SELECT/);
  assert.match(executable, /company_id IS NULL/);
  assert.match(executable, /IS DISTINCT FROM/);
  assert.doesNotMatch(executable, /\b(UPDATE|DELETE|INSERT|ALTER|CREATE|DROP)\b/i);
});

test('all candidate artifacts remain outside numbered migrations', () => {
  const files = fs.readdirSync(impl);
  assert.ok(files.length > 0);
  assert.ok(files.every(name => name.includes('CANDIDATE-NOT-APPROVED')));
});

test('source review package excludes secrets and identifies deferred live gates', () => {
  const doc = fs.readFileSync(path.join(root, 'docs/EAZINVOICE-OPTION-B-GATE-2B-A-REMEDIATION-R4-3-2-D-SOURCE-REVIEW-PACKAGE.md'), 'utf8');
  assert.match(doc, /credentials/);
  assert.match(doc, /outside executable migration discovery/);
});
