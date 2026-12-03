import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'database/design/option-b-corrected-track/implementation');
const names = Array.from({length:9}, (_,i) => `group-a2-0${i+1}-${['resource-preparation','unique-targets','financial-constraints','historical-audits','dependency-reconciliation','constraint-validation','mandatory-ownership','ownership-immutability','candidate-only-preparation'][i]}-CANDIDATE-NOT-APPROVED.sql`);

test('Batch A2 has nine candidate units and remains design-only', () => {
  for (const n of names) { assert.ok(fs.existsSync(path.join(dir,n)), n); assert.match(fs.readFileSync(path.join(dir,n),'utf8'), /CANDIDATE ONLY/i); }
  const d = JSON.parse(fs.readFileSync(path.join(root,'database/design/option-b-corrected-track-a2-dependencies-DRAFT.json')));
  assert.equal(d.execution, 'disabled');
  assert.ok(d.deferred.includes('batch-a3-ledger-journal-financial-event-relationships'));
});

test('Batch A2 does not invent vendor-payment persistence', () => {
  const text = names.map(n => fs.readFileSync(path.join(dir,n),'utf8')).join('\n');
  assert.doesNotMatch(text, /CREATE TABLE[^;]*vendor_payments/i);
});

test('candidate-only resources are not treated as historical resources', () => {
  const text = fs.readFileSync(path.join(root,'docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A2-OBJECT-CHECKLIST.md'),'utf8');
  assert.match(text, /candidate-only/);
});

test('Batch A2 structural units contain canonical targets, ownership keys and guarded audits', () => {
  const u2 = fs.readFileSync(path.join(dir, names[1]), 'utf8');
  const u3 = fs.readFileSync(path.join(dir, names[2]), 'utf8');
  const u4 = fs.readFileSync(path.join(dir, names[3]), 'utf8');
  const u5 = fs.readFileSync(path.join(dir, names[4]), 'utf8');
  const u8 = fs.readFileSync(path.join(dir, names[7]), 'utf8');
  assert.match(u2, /a2_vendor_bills_company_id_uq/);
  assert.match(u2, /a2_credit_notes_company_id_uq/);
  assert.match(u2, /a2_vendor_credits_company_id_uq/);
  assert.ok((u3.match(/REFERENCES eazinvoice_companies\(id,business_id\)/g) || []).length >= 7);
  assert.ok((u4.match(/missing_ownership/g) || []).length >= 7);
  assert.match(u5, /pg_constraint/);
  assert.doesNotMatch(u5, /RAISE EXCEPTION 'Batch A2 uniqueness activation requires/);
  assert.ok((u8.match(/CREATE TRIGGER/g) || []).length >= 7);
});

test('Batch A2 covers historical uniqueness and underlying transaction consistency', () => {
  const u2 = fs.readFileSync(path.join(dir, names[1]), 'utf8');
  const u3 = fs.readFileSync(path.join(dir, names[2]), 'utf8');
  const u4 = fs.readFileSync(path.join(dir, names[3]), 'utf8');
  const u5 = fs.readFileSync(path.join(dir, names[4]), 'utf8');
  assert.match(u2, /a2_credit_notes_company_idempotency_uq/);
  assert.match(u2, /a2_vendor_credits_company_idempotency_uq/);
  assert.match(u2, /company_number_unconditional_uq/);
  assert.match(u3, /a2_credit_notes_invoice_customer_fk/);
  assert.match(u3, /a2_vendor_credits_bill_vendor_fk/);
  assert.doesNotMatch(u3, /a2_payment_reversals_payment_invoice_fk/);
  assert.match(u3, /a2_customer_refunds_credit_invoice_fk/);
  assert.ok((u4.match(/idempotency_duplicates/g) || []).length >= 6);
  assert.match(u5, /eazinvoice_credit_notes_business_id_credit_note_number_key/);
  assert.match(u5, /pg_depend/);
  assert.doesNotMatch(u5, /old_count/);
});

test('Batch A2-R3.1 requires executable catalog checks and corrected unique targets', () => {
  const u1 = fs.readFileSync(path.join(dir, names[0]), 'utf8');
  const u2 = fs.readFileSync(path.join(dir, names[1]), 'utf8');
  assert.match(u1, /eazinvoice_companies/);
  assert.match(u1, /eazinvoice_businesses/);
  assert.match(u1, /pg_constraint/);
  assert.match(u1, /financial type mismatch/);
  assert.match(u1, /Candidate-only preparation pending/);
  assert.match(u2, /a2_credit_notes_company_source_invoice_uq/);
  assert.doesNotMatch(u2, /a2_credit_notes_company_number_uq/);
  assert.doesNotMatch(u2, /a2_vendor_credits_company_number_uq/);
  assert.match(u2, /Candidate-only prerequisite missing/);
});

test('Batch A2-R3.1 Unit 01 contains the independent sixteen-pair financial matrix', () => {
  const u1 = fs.readFileSync(path.join(dir, names[0]), 'utf8');
  const expected = [
    ['eazinvoice_vendor_bills','vendor_id','eazinvoice_vendors','id'],
    ['eazinvoice_credit_notes','source_invoice_id','eazinvoice_invoices','id'],
    ['eazinvoice_credit_notes','customer_id','eazinvoice_customers','id'],
    ['eazinvoice_vendor_credits','source_vendor_bill_id','eazinvoice_vendor_bills','id'],
    ['eazinvoice_vendor_credits','vendor_id','eazinvoice_vendors','id'],
    ['eazinvoice_payment_reversals','original_payment_id','eazinvoice_payments','id'],
    ['eazinvoice_payment_reversals','invoice_id','eazinvoice_invoices','id'],
    ['eazinvoice_vendor_payment_reversals','vendor_bill_id','eazinvoice_vendor_bills','id'],
    ['eazinvoice_vendor_payment_reversals','vendor_id','eazinvoice_vendors','id'],
    ['eazinvoice_customer_refunds','source_credit_note_id','eazinvoice_credit_notes','id'],
    ['eazinvoice_customer_refunds','source_invoice_id','eazinvoice_invoices','id'],
    ['eazinvoice_customer_refunds','source_payment_id','eazinvoice_payments','id'],
    ['eazinvoice_customer_refunds','customer_id','eazinvoice_customers','id'],
    ['eazinvoice_vendor_refunds','source_vendor_credit_id','eazinvoice_vendor_credits','id'],
    ['eazinvoice_vendor_refunds','source_vendor_bill_id','eazinvoice_vendor_bills','id'],
    ['eazinvoice_vendor_refunds','vendor_id','eazinvoice_vendors','id']
  ];
  for (const [child, childColumn, parent, parentColumn] of expected) {
    assert.match(u1, new RegExp(`'${child}','${childColumn}','${parent}','${parentColumn}'`));
  }
  assert.doesNotMatch(u1, /vendor_payment_reversals','original_payment_id','eazinvoice_payments/);
  assert.match(u1, /ANY\(c\.conkey\)/);
  assert.match(u1, /array_position\(c\.conkey/);
});

test('Batch A2-R3.2 rejects legacy payment/invoice coupling and gates candidate preparation', () => {
  const u1 = fs.readFileSync(path.join(dir, names[0]), 'utf8');
  const u2 = fs.readFileSync(path.join(dir, names[1]), 'utf8');
  const u3 = fs.readFileSync(path.join(dir, names[2]), 'utf8');
  const u9 = fs.readFileSync(path.join(dir, names[8]), 'utf8');
  assert.ok(u1.indexOf('ALTER TABLE eazinvoice_vendor_bills ADD COLUMN IF NOT EXISTS company_id') < u1.indexOf('Batch A2 ownership type mismatch'));
  assert.doesNotMatch(u2, /a2_payments_company_invoice_uq/);
  assert.doesNotMatch(u3, /a2_payment_reversals_payment_invoice_fk/);
  assert.doesNotMatch(u3, /eazinvoice_payments\(company_id,id,invoice_id\)/);
  assert.match(u9, /Candidate-only authoritative definition missing/);
  assert.match(u9, /a2_reservation_company_fk/);
  assert.match(u9, /a2_reservation_payment_fk/);
});
