import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';

const root = process.cwd();
const read = (name) => fs.readFileSync(`${root}/${name}`, 'utf8');
const audit = read('database/design/option-b-corrected-track/implementation/group-a2-r3-3-historical-integrity-audit-CANDIDATE-NOT-APPROVED.sql');
const unique = read('database/design/option-b-corrected-track/implementation/group-a2-r3-3-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql');
const reconcile = read('database/design/option-b-corrected-track/implementation/group-a2-r3-3-restrictive-reconciliation-CANDIDATE-NOT-APPROVED.sql');

test('R3.3 audit candidates are read-only and preserve execution lockout', () => {
  for (const sql of [audit, unique, reconcile]) {
    assert.match(sql, /CANDIDATE ONLY/);
    assert.match(sql, /BEGIN READ ONLY;/);
    assert.match(sql, /COMMIT;/);
    const executable = sql.replace(/--[^\n]*/g, '');
    assert.doesNotMatch(executable, /\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE|GRANT|REVOKE)\b/i);
    assert.doesNotMatch(executable, /CASCADE/i);
  }
});

test('historical audit covers ownership, financial lineage, nullable references and classification', () => {
  for (const name of ['vendor_bills_invalid_company','credit_notes_invalid_company','vendor_credits_invalid_company','payment_reversals_invalid_company','vendor_payment_reversals_invalid_company','customer_refunds_invalid_company','vendor_refunds_invalid_company','vendor_bill_vendor_orphan_or_cross_company','credit_note_invoice_or_customer_mismatch','vendor_credit_bill_or_vendor_mismatch','customer_reversal_payment_or_invoice_mismatch','vendor_reversal_payment_bill_vendor_mismatch','customer_refund_lineage_mismatch','vendor_refund_lineage_mismatch','allocation_payment_invoice_mismatch','reservation_payment_allocation_mismatch','candidate_reversal_or_refund_lineage_mismatch','payment_unallocated_customer','payment_allocated_customer','payment_vendor','payment_ambiguous_direction_or_identity','payment_empty_vs_null_identity']) assert.match(audit, new RegExp(name));
  assert.match(audit, /LEFT JOIN/);
  assert.match(audit, /btrim\(coalesce\(p\.payment_direction/);
});

test('pre-uniqueness gate preserves historical A2 targets and applicable Stage C targets', () => {
  for (const name of ['a2_vendor_bills_company_vendor_number_uq','a2_credit_notes_company_number_unconditional_uq','a2_vendor_credits_company_number_unconditional_uq','a2_credit_notes_company_idempotency_uq','a2_vendor_credits_company_idempotency_uq','a2_payment_reversals_company_idempotency_uq','a2_vendor_payment_reversals_company_idempotency_uq','a2_customer_refunds_company_idempotency_uq','a2_vendor_refunds_company_idempotency_uq','a1_invoices_company_number_uq','a2r_provider_event_namespace_uq']) assert.match(unique, new RegExp(name));
  assert.match(unique, /<> ''/);
  assert.match(unique, /indpred/);
  assert.match(unique, /indnullsnotdistinct/);
});

test('restrictive reconciliation excludes primary keys and requires exact catalog evidence before any future removal', () => {
  for (const name of ['eazinvoice_vendor_bills_business_vendor_ref_idx','eazinvoice_credit_notes_business_id_credit_note_number_key','eazinvoice_vendor_credits_business_id_vendor_credit_number_key','eazinvoice_credit_notes_idempotency_idx','eazinvoice_vendor_credits_idempotency_idx','eazinvoice_payment_reversals_idempotency_idx','eazinvoice_vendor_payment_reversals_idempotency_idx','eazinvoice_customer_refunds_idempotency_idx','eazinvoice_vendor_refunds_idempotency_idx']) assert.match(reconcile, new RegExp(name));
  assert.match(reconcile, /classid/);
  assert.match(reconcile, /refclassid/);
  assert.match(reconcile, /deptype/);
  assert.match(reconcile, /contype='p'/);
  assert.doesNotMatch(reconcile, /DROP\s+(INDEX|CONSTRAINT)/i);
});

test('frozen combined structural source is unchanged', () => {
  const bytes = fs.readFileSync(`${root}/database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql`);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex').toUpperCase(), 'CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F');
});
