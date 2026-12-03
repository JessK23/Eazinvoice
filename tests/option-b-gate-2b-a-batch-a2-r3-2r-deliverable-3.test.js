import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';

const root = process.cwd();
const fixture = fs.readFileSync(`${root}/tests/fixtures/option-b-r3-2r-deliverable-3-behavioral.sql`, 'utf8');
const policy = fs.readFileSync(`${root}/docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md`, 'utf8');

test('Deliverable 3 fixture is explicit, rollback-bounded, and non-executable by default', () => {
  assert.match(fixture, /NON-EXECUTABLE DELIVERABLE 3/);
  assert.match(fixture, /BEGIN;/);
  assert.match(fixture, /ROLLBACK;/);
  assert.doesNotMatch(fixture, /CREATE\s+(TABLE|ROLE)|ALTER\s+TABLE|DROP\s+TABLE/i);
  assert.match(fixture, /eazinvoice_payment_refund_reservations/);
  assert.match(fixture, /eazinvoice_candidate_refund_events/);
});

test('fixture contains actual positive operations, negative handlers, and exact outcomes', () => {
  for (const table of ['eazinvoice_payments','eazinvoice_payment_allocations','eazinvoice_payment_refund_reservations','eazinvoice_candidate_allocation_reversals','eazinvoice_candidate_payment_reversals','eazinvoice_candidate_refund_events','eazinvoice_payment_reversals','eazinvoice_customer_refunds','eazinvoice_vendor_payment_reversals','eazinvoice_vendor_refunds']) {
    assert.match(fixture, new RegExp(`INSERT INTO ${table}`));
  }
  for (const constraint of ['a2r_payment_direction_ck','a2r_payment_direction_identity_ck','a2r_customer_reversal_payment_fk','a2r_customer_reversal_customer_payment_fk','a2r_customer_refund_companions_ck','a2r_vendor_reversal_payment_fk','a2r_vendor_refund_payment_fk','a2r_vendor_refund_companions_ck','a2r_reservation_allocation_payment_fk','a2r_refund_reservation_lineage_fk','a2r_customer_reversal_direction_ck','a2r_refund_exact_reservation_identity_fk','a2r_refund_provider_identity_pair_ck','a2r_provider_event_namespace_uq']) assert.match(fixture, new RegExp(constraint));
  assert.match(fixture, /RAISE EXCEPTION 'unexpected success' USING ERRCODE='45000'/);
  assert.match(fixture, /GET STACKED DIAGNOSTICS s=RETURNED_SQLSTATE,n=CONSTRAINT_NAME/);
  assert.match(fixture, /gateway-a','same-event/);
  assert.match(fixture, /gateway-b','same-event/);
  assert.match(fixture, /d3-reservation-unallocated',NULL,NULL/);
  assert.match(fixture, /d3-reservation-allocated','gateway-a'/);
});

test('approved accounting policy and frozen structural source remain present', () => {
  for (const id of Array.from({ length: 27 }, (_, i) => `FIN-${String(i + 1).padStart(2, '0')}`)) assert.match(policy, new RegExp(`\\| ${id} \\|`));
  const frozen = fs.readFileSync(`${root}/database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql`);
  assert.equal(crypto.createHash('sha256').update(frozen).digest('hex').toUpperCase(), 'CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F');
});
