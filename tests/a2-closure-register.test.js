import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateA2ClosureRegister} from '../scripts/a2-closure-register-validator.mjs';
const register=JSON.parse(fs.readFileSync('database/design/option-b-corrected-track/batch-a2-mandatory-closure-register.json','utf8'));
test('Batch A2 register blocks integrated acceptance while allowing retained A3 preparation',()=>{assert.equal(validateA2ClosureRegister(register),true);assert.throws(()=>validateA2ClosureRegister(register,{integrated:true}),/blocks integrated/);});
test('closure register rejects duplicate IDs and unsupported closure',()=>{const x=structuredClone(register);x.entries[1].id=x.entries[0].id;assert.throws(()=>validateA2ClosureRegister(x),/duplicate/);const y=structuredClone(register);y.entries[0].classification='closed';assert.throws(()=>validateA2ClosureRegister(y),/unsupported/);});
test('closure register rejects missing acceptance evidence claims',()=>{const x=structuredClone(register);x.entries[0].acceptanceEvidence=['unsupported local claim'];assert.throws(()=>validateA2ClosureRegister(x),/unverifiable/);});
test('closure register rejects material definition drift while retaining ID',()=>{const x=structuredClone(register);x.entries[0].requiredResolution='weakened resolution';assert.throws(()=>validateA2ClosureRegister(x),/definition drift/);});
