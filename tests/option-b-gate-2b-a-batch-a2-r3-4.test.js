import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateDescriptor } from './helpers/a2-r3b-validators.mjs';

const root = process.cwd();
const read = (p) => fs.readFileSync(`${root}/${p}`, 'utf8');
const audit = read('database/design/option-b-corrected-track/implementation/group-a2-r3-3-historical-integrity-audit-CANDIDATE-NOT-APPROVED.sql');
const unique = read('database/design/option-b-corrected-track/implementation/group-a2-r3-3-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql');
const reconcile = read('database/design/option-b-corrected-track/implementation/group-a2-r3-3-restrictive-reconciliation-CANDIDATE-NOT-APPROVED.sql');
const fixture = read('tests/fixtures/option-b-r3-2r-deliverable-3-behavioral.sql');

test('R3.4 candidates remain read-only and execution-disabled', () => {
  for (const sql of [audit, unique, reconcile]) {
    assert.match(sql, /BEGIN READ ONLY/);
    assert.match(sql, /COMMIT/);
    assert.doesNotMatch(sql.replace(/--[^\n]*/g, ''), /\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE|GRANT|REVOKE)\b/i);
    assert.doesNotMatch(sql.replace(/--[^\n]*/g, ''), /CASCADE/i);
  }
});

test('R3.4 historical audit uses row-level and lineage checks', () => {
  assert.doesNotMatch(audit, /FROM pg_catalog\.pg_class r/);
  for (const label of ['credit_note_invoice_customer_identity_mismatch','refund_reservation_allocation_identity_mismatch','payment_missing_customer_companion','payment_missing_vendor_companion','payment_unresolved_mapping']) assert.match(audit, new RegExp(label));
  assert.match(audit, /IS DISTINCT FROM/);
});

test('R3.4 pre-uniqueness covers all nine historical A2 definitions and applicable Stage C targets', () => {
  for (const name of ['a2_vendor_bills_company_vendor_number_uq','a2_credit_notes_company_number_unconditional_uq','a2_vendor_credits_company_number_unconditional_uq','a2_credit_notes_company_idempotency_uq','a2_vendor_credits_company_idempotency_uq','a2_payment_reversals_company_idempotency_uq','a2_vendor_payment_reversals_company_idempotency_uq','a2_customer_refunds_company_idempotency_uq','a2_vendor_refunds_company_idempotency_uq','a1_invoices_company_number_uq','a2r_provider_event_namespace_uq']) assert.match(unique, new RegExp(name));
  for (const label of ['duplicate_vendor_bill_number','duplicate_credit_note_number','duplicate_vendor_credit_number','duplicate_credit_note_idempotency','duplicate_vendor_credit_idempotency','duplicate_payment_reversal_idempotency','duplicate_vendor_payment_reversal_idempotency','duplicate_customer_refund_idempotency','duplicate_vendor_refund_idempotency']) assert.match(unique, new RegExp(label));
  assert.match(unique, /indpred/);
});

test('R3.4 reconciliation separates constraint/index OIDs and inventories all relation indexes', () => {
  assert.match(reconcile, /legacy_constraint_oid/);
  assert.match(reconcile, /constraint_index_oid/);
  assert.match(reconcile, /legacy_index_oid/);
  assert.match(reconcile, /COALESCE\(c\.conindid,i\.oid\)/);
  assert.match(reconcile, /pg_get_constraintdef\(c\.oid/);
  assert.match(reconcile, /FROM pg_index x/);
  assert.match(reconcile, /contype='p'/);
  assert.match(reconcile, /DO \$\$/);
  assert.match(reconcile, /A2 restrictive reconciliation failed/);
  assert.match(reconcile, /indisunique AND x\.indisvalid AND x\.indisready AND x\.indimmediate/);
  assert.match(reconcile, /replacement_cols/);
  assert.match(reconcile, /indoption::smallint\[\]/);
  assert.match(reconcile, /indnullsnotdistinct/);
  assert.match(reconcile, /pg_depend/);
  assert.match(reconcile, /deptype NOT IN/);
  assert.match(reconcile, /incompatible replacement/);
  assert.doesNotMatch(reconcile.replace(/--[^\n]*/g, ''), /DROP\s+|CASCADE/i);
});

test('R3.4 restrictive reconciliation is an executable fail-closed gate', () => {
  assert.match(unique, /DO \$\$/);
  assert.match(unique, /RAISE EXCEPTION 'A2 uniqueness gate failed/);
  assert.match(unique, /WHERE idempotency_key IS NOT NULL/);
  assert.match(unique, /provider_namespace IS NOT NULL AND provider_event_id IS NOT NULL/);
});

test('R3.4 validator rejects authoritative definition drift through its public contract', () => {
  const a = JSON.parse(fs.readFileSync('database/design/option-b-corrected-track-a2-dependencies-DRAFT.json','utf8'));
  const b = JSON.parse(fs.readFileSync('database/design/option-b-corrected-track-dependencies-DRAFT.json','utf8'));
  validateDescriptor(a,b);
  const drift = JSON.parse(JSON.stringify(b));
  const unit = drift.units.find((u) => u.id === 'group-a2-r3-2r-stage-c-unique-targets');
  unit.gate = 'tampered';
  assert.throws(() => validateDescriptor(a,drift), /inconsistent authoritative stage definitions/);
});

test('R3.4 behavioral fixture has canonical parent ownership, idempotent setup and explicit rejection capture', () => {
  assert.match(fixture, /vendor_bills\(id,owner_user_id,business_id,company_id/);
  assert.match(fixture, /credit_notes\(id,business_id,company_id/);
  assert.match(fixture, /vendor_credits\(id,business_id,company_id/);
  assert.doesNotMatch(fixture, /ON CONFLICT\s*\(id\)\s*DO NOTHING/i);
  assert.match(fixture, /RETURNED_SQLSTATE/);
  assert.match(fixture, /CONSTRAINT_NAME/);
  assert.match(fixture, /unexpected success/);
});
