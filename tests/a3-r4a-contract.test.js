import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateR4AContract } from '../scripts/a3-r4a-contract-validator.mjs';

const path = 'database/design/option-b-corrected-track/batch-a3-r4a-financial-authority-contract.json';
const base = JSON.parse(fs.readFileSync(path, 'utf8'));
test('R4-A contract validates offline and remains disabled', () => assert.equal(validateR4AContract(base), true));
test('R4-A rejects missing resources and relationships', () => { const x=structuredClone(base); x.resources=x.resources.filter(r=>r.id!=='financial_events'); assert.throws(()=>validateR4AContract(x),/mandatory resource/); const y=structuredClone(base); y.relationships=[]; assert.throws(()=>validateR4AContract(y),/required relationship/); });
test('R4-A rejects prerequisite cycles and missing authority evidence', () => { const x=structuredClone(base); x.dependencyGraph.edges.push(['ownership-immutability','historical-resource-preflight']); assert.throws(()=>validateR4AContract(x),/cycle/); const y=structuredClone(base); y.financialSourceTypes=[]; assert.throws(()=>validateR4AContract(y),/financial authority/); });
test('R4-A rejects contradictory company uniqueness contracts', () => { const x=structuredClone(base); x.uniqueTargets.find(t=>t.id==='UQ-ACCOUNT-CODE').predicate='business only'; assert.throws(()=>validateR4AContract(x),/company-scoped/); });
