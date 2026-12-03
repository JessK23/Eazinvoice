import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const sql=fs.readFileSync('database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql','utf8');
test('R3.2R structural candidate prepares ownership before catalog gates',()=>{assert.match(sql,/ADD COLUMN IF NOT EXISTS business_id text/);assert.ok(sql.indexOf('ADD COLUMN IF NOT EXISTS business_id')<sql.indexOf('Exact candidate PK mismatch'));});
test('R3.2R structural candidate contains exact financial lineage targets',()=>{for(const x of ['a2r_reservation_allocation_payment_fk','a2r_allocation_reversal_lineage_fk','a2r_refund_reservation_lineage_fk','a2r_refund_allocation_lineage_fk']) assert.match(sql,new RegExp(x));});
test('R3.2R structural candidate rejects ambiguous direction and supports provider namespace',()=>{assert.match(sql,/payment_direction_ck/);assert.match(sql,/a2r_vendor_reversal_payment_fk/);assert.match(sql,/a2r_vendor_refund_payment_fk/);assert.match(sql,/a2r_provider_event_namespace_uq/);});
test('R3.2R remains candidate-only and does not register execution',()=>{assert.match(sql,/CANDIDATE ONLY/);assert.doesNotMatch(sql,/migration-manifest|approvedForExecution|INSERT INTO .*migrations/i);});
