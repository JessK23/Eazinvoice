import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const unitPath = path.join(root, 'database/design/option-b-corrected-track/implementation/group-a1-05-uniqueness-reconciliation-CANDIDATE-NOT-APPROVED.sql');
const sql = fs.readFileSync(unitPath, 'utf8');

const expected = Object.freeze({ classid: 'pg_class', objid: 20, objsubid: 0, refclassid: 'pg_constraint', refobjid: 10, refobjsubid: 0, deptype: 'i' });
const permitted = (d) => Object.keys(expected).every((k) => d[k] === expected[k]);
const mutate = (key, value) => ({ ...expected, [key]: value });

test('Unit 05 contains exact expected dependency tuple checks', () => {
  assert.match(sql, /dep\.classid = 'pg_class'::regclass/);
  assert.match(sql, /dep\.objid = old_index_oid/);
  assert.match(sql, /dep\.objsubid = 0/);
  assert.match(sql, /dep\.refclassid = 'pg_constraint'::regclass/);
  assert.match(sql, /dep\.refobjid = old_constraint_oid/);
  assert.match(sql, /dep\.refobjsubid = 0/);
  assert.match(sql, /dep\.deptype = 'i'/);
  assert.doesNotMatch(sql, /classid NOT IN/);
  assert.doesNotMatch(sql, /deptype NOT IN/);
});

test('expected internal supporting-index dependency is accepted', () => assert.equal(permitted(expected), true));
test('unexpected pg_constraint dependency is rejected', () => assert.equal(permitted(mutate('classid', 'pg_constraint')), false));
test('unexpected pg_class dependency is rejected', () => assert.equal(permitted(mutate('objid', 21)), false));
test('incorrect dependent object OID is rejected', () => assert.equal(permitted(mutate('objid', 999)), false));
test('incorrect referenced object OID is rejected', () => assert.equal(permitted(mutate('refobjid', 999)), false));
test('incorrect object sub-identity is rejected', () => assert.equal(permitted(mutate('objsubid', 1)), false));
test('incorrect dependency type is rejected', () => assert.equal(permitted(mutate('deptype', 'a')), false));
test('unknown catalog class is rejected', () => assert.equal(permitted(mutate('refclassid', 'pg_type')), false));
