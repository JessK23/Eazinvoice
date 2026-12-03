import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCatalog, buildSpecification, validateIdentifier } from '../scripts/option-b-generate-ownership-candidates.mjs';
import { validate } from '../scripts/option-b-validate-ownership-candidates.mjs';
test('source catalog does not classify an unrelated prefixed table by name',()=>{const c=extractCatalog([{relativePath:'x.sql',text:'CREATE TABLE eazinvoice_reports(id text);'}]);assert.equal(c[0].table,'eazinvoice_reports');assert.deepEqual(c[0].columns,['id:text']);});
test('source catalog separates create from reference evidence',()=>{const c=extractCatalog([{relativePath:'x.sql',text:'CREATE TABLE a(id text); ALTER TABLE a ADD CONSTRAINT x FOREIGN KEY(id) REFERENCES b(id);'}]);assert.equal(c.length,1);assert.equal(c[0].createdBy.length,1);assert.deepEqual(c[0].references,['b']);});
test('unsafe identifiers fail closed',()=>{assert.throws(()=>validateIdentifier('x;DROP TABLE y'));});
test('validator rejects missing trigger and FK coverage',()=>{const spec=buildSpecification(extractCatalog([{relativePath:'x.sql',text:'CREATE TABLE eazinvoice_companies(id text, business_id text, company_id text); CREATE TABLE eazinvoice_company_kyc_profiles(id text, company_id text, business_id text);'}]));const errors=validate(spec,{prerequisites:'eazinvoice_company_kyc_profiles',composite:'',audit:'',immutable:''});assert.ok(errors.some(e=>e.includes('missing immutability')));assert.ok(errors.some(e=>e.includes('missing orphan')));assert.ok(errors.some(e=>e.includes('missing composite')));});
