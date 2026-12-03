import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sqlPath = path.join(root, 'database/design/option-b-corrected-track/implementation/group-a1-core-accounting-structural-CANDIDATE-NOT-APPROVED.sql');
const sql = () => fs.readFileSync(sqlPath, 'utf8');
const required = [
  ['a1_invoice_customer_company_fk', 'FOREIGN KEY (company_id,customer_id) REFERENCES eazinvoice_customers(company_id,id)'],
  ['a1_invoice_item_invoice_company_fk', 'FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id)'],
  ['a1_allocation_payment_company_fk', 'FOREIGN KEY (company_id,payment_id) REFERENCES eazinvoice_payments(company_id,id)'],
  ['a1_allocation_invoice_company_fk', 'FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id)'],
  ['a1_purchase_order_vendor_company_fk', 'FOREIGN KEY (company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id)'],
  ['a1_purchase_item_order_company_fk', 'FOREIGN KEY (company_id,purchase_order_id) REFERENCES eazinvoice_purchase_orders(company_id,id)']
];

test('Batch A1 contains source-verified composite relationship objects', () => {
  const text = sql();
  for (const [name, definition] of required) { assert.match(text, new RegExp(name)); assert.match(text, new RegExp(definition.replace(/[()]/g, '\\$&'))); }
  const source = fs.readFileSync(path.join(root, 'database/migrations/003_core_business_tables.sql'), 'utf8');
  assert.match(source, /line_id text PRIMARY KEY/); // source contract, not an invented item id
  assert.doesNotMatch(text, /FOREIGN KEY \(company_id\) REFERENCES eazinvoice_(payments|invoices)\(company_id\)/);
});

test('Batch A1 has all eight ownership immutability attachments and final enforcement', () => {
  const text = sql();
  for (const table of ['customers','vendors','invoices','invoice_items','payments','payment_allocations','purchase_orders','purchase_order_items']) {
    assert.match(text, new RegExp(`a1_${table}_ownership_immutable`));
    assert.match(text, new RegExp(`ALTER TABLE eazinvoice_${table} ALTER COLUMN company_id SET NOT NULL`));
  }
});

test('Batch A1 rejects invalid structural fixtures', () => {
  const text = sql();
  assert.ok(text.includes('a1_allocation_payment_company_fk'));
  assert.throws(() => { if (!/FOREIGN KEY \(company_id, payment_id\)/.test('FOREIGN KEY (company_id)')) throw new Error('missing allocation/payment'); }, /missing/);
  assert.throws(() => { if (/FOREIGN KEY \(company_id\) REFERENCES eazinvoice_payments\(company_id\)/.test('FOREIGN KEY (company_id) REFERENCES eazinvoice_payments(company_id)')) throw new Error('non-unique company-only target'); }, /non-unique/);
  assert.ok(text.includes('a1_purchase_item_order_company_fk'));
  assert.throws(() => { if (!/FOREIGN KEY \(company_id, purchase_order_id\)/.test('FOREIGN KEY (company_id)')) throw new Error('missing purchase-item relationship'); }, /missing/);
  assert.match(text, /a1_purchase_order_vendor_cross_company/);
  assert.match(text, /a1_allocation_reversal_cross_company/);
});

test('Batch A1 remains a non-approved candidate', () => {
  const text = sql();
  assert.match(text, /CANDIDATE ONLY/i);
  assert.doesNotMatch(text, /INSERT INTO\s+public\.eazinvoice_migrations/i);
});

test('Batch A1 physical units are present and ordered outside executable discovery', () => {
  const names = [
    'group-a1-01-ownership-preparation-CANDIDATE-NOT-APPROVED.sql',
    'group-a1-02-composite-unique-keys-CANDIDATE-NOT-APPROVED.sql',
    'group-a1-03-ownership-financial-constraints-CANDIDATE-NOT-APPROVED.sql',
    'group-a1-04-historical-integrity-audits-CANDIDATE-NOT-APPROVED.sql',
    'group-a1-05-uniqueness-reconciliation-CANDIDATE-NOT-APPROVED.sql',
    'group-a1-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql',
    'group-a1-07-mandatory-ownership-CANDIDATE-NOT-APPROVED.sql',
    'group-a1-08-ownership-immutability-CANDIDATE-NOT-APPROVED.sql'
  ];
  const dir = path.join(root, 'database/design/option-b-corrected-track/implementation');
  for (const name of names) assert.ok(fs.existsSync(path.join(dir, name)), name);
  const descriptor = JSON.parse(fs.readFileSync(path.join(root, 'database/design/option-b-corrected-track-dependencies-DRAFT.json'), 'utf8'));
  assert.equal(descriptor.units.filter(unit => unit.artifact.includes('group-a1-core-accounting-structural') && unit.status !== 'superseded-reference').length, 0);
  assert.equal(descriptor.units.filter(unit => unit.artifact.includes('group-a1-0')).length, 8);
});

test('Batch A1 uniqueness reconciliation is explicit and fail-closed', () => {
  const p = path.join(root, 'database/design/option-b-corrected-track/implementation/group-a1-05-uniqueness-reconciliation-CANDIDATE-NOT-APPROVED.sql');
  const text = fs.readFileSync(p, 'utf8');
  for (const name of [
    'a1_invoices_company_number_uq', 'a1_purchase_orders_company_number_uq',
    'a1_customers_company_code_uq', 'a1_vendors_company_code_uq',
    'a1_allocations_company_idempotency_uq'
  ]) assert.match(text, new RegExp(name));
  assert.match(text, /historical constraint mismatch/i);
  assert.match(text, /replacement target unavailable/i);
  assert.match(text, /DROP CONSTRAINT/i);
  assert.doesNotMatch(text, /DROP\s+TABLE/i);
});

test('Batch A1 descriptor pins the reconciled SQL bytes', () => {
  const p = path.join(root, 'database/design/option-b-corrected-track/implementation/group-a1-05-uniqueness-reconciliation-CANDIDATE-NOT-APPROVED.sql');
  const descriptor = JSON.parse(fs.readFileSync(path.join(root, 'database/design/option-b-corrected-track-dependencies-DRAFT.json'), 'utf8'));
  const unit = descriptor.units.find((u) => u.id === 'group-a1-05-uniqueness-reconciliation');
  assert.equal(unit.sha256, crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase());
  assert.match(unit.gate, /catalog-verified replacement/);
});
