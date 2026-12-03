import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalRequestDigest, operationDefinition, supportedCapabilityOperations } from '../apps/api/src/trusted-capability-contract.mjs';
import fs from 'node:fs';
test('operation registry rejects unknown operations and fixes replay policy',()=>{assert.equal(operationDefinition('read').replayPolicy,'reusable_read');assert.equal(operationDefinition('refund').replayPolicy,'specialized_single_use');assert.throws(()=>operationDefinition('unknown-operation'));assert.ok(supportedCapabilityOperations().length>=10);});
test('canonical request digest is stable across insertion order',()=>{const a=canonicalRequestDigest({operation:'refund',userId:'u',businessId:'b',companyId:'c',resourceScope:'payment',materialParameters:{amount:'10.00',currency:'INR'}});const b=canonicalRequestDigest({materialParameters:{currency:'INR',amount:'10.00'},companyId:'c',resourceScope:'payment',businessId:'b',userId:'u',operation:'refund'});assert.deepEqual(a,b);});
test('issuer uses registry rather than substring classification',()=>{const s=fs.readFileSync('apps/api/src/trusted-capability-issuer.mjs','utf8');assert.match(s,/operationDefinition/);assert.match(s,/canonicalRequestDigest/);assert.doesNotMatch(s,/includes\(x\)/);});
test('transaction context candidate permits one effective scope per transaction',()=>{const s=fs.readFileSync('database/design/option-b-corrected-track/implementation/transaction-authorization-context-CANDIDATE-NOT-APPROVED.sql','utf8');assert.match(s,/UNIQUE\(backend_pid, transaction_id\)/);});
