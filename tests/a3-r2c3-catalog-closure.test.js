import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateA3ClosureRegister, validateEvidence } from '../scripts/a3-closure-register-validator.mjs';
import { validateUnit05Source, validateUnit06Source as validateUnit06SourceImpl } from '../scripts/a3-unit05-source-validator.mjs';

const unit05 = fs.readFileSync('database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql','utf8');
const unit06 = fs.readFileSync('database/design/option-b-corrected-track/implementation/group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql','utf8');
const unit01 = fs.readFileSync('database/design/option-b-corrected-track/implementation/group-a3-01-resource-ownership-preparation-CANDIDATE-NOT-APPROVED.sql','utf8');
const unit02 = fs.readFileSync('database/design/option-b-corrected-track/implementation/group-a3-02-composite-unique-targets-CANDIDATE-NOT-APPROVED.sql','utf8');
const canonical = fs.readFileSync('database/design/option-b-corrected-track/implementation/canonical-company-schema-CANDIDATE-NOT-APPROVED.sql','utf8');
const unit03 = fs.readFileSync('database/design/option-b-corrected-track/implementation/group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql','utf8');
const historicalPaths = ['008_accounting_foundation.sql','009_accounting_journals_and_books.sql','013_financial_events_accounting_posting.sql','023_transactional_financial_persistence.sql','044_accounting_integrity_reversals_reconciliation.sql'].map(name => `database/migrations/${name}`);
const historical = historicalPaths.map(path => ({ path, source: fs.readFileSync(path,'utf8') }));
const sourceInputs = { unit01, unit02, unit03, canonical, historical };
const validateUnit06Source = (source, sources = {}) => validateUnit06SourceImpl(source, { ...sourceInputs, ...sources });
const register = JSON.parse(fs.readFileSync('docs/EAZINVOICE-BATCH-A3-CUMULATIVE-ARCHITECTURE-CLOSURE-REGISTER.json','utf8'));

test('Unit05 is read-only and checks exact normalized catalog fields', () => {
  assert.match(unit05, /BEGIN READ ONLY/);
  assert.doesNotMatch(unit05.replace(/--.*$/gm, ''), /ALTER TABLE|DROP CONSTRAINT|CASCADE/);
  for (const token of ['conrelid','confrelid','conkey','confkey','conmatchtype','confupdtype','confdeltype','condeferrable','condeferred','convalidated','classid','objid','objsubid','refclassid','refobjid','refobjsubid','deptype','indisunique','indisvalid','indisready','indpred','indexprs','indnullsnotdistinct']) assert.match(unit05, new RegExp(token));
});

test('Unit05 mutations fail the structural contract', () => {
  assert.throws(() => validateUnit05Source(unit05.replace('BEGIN READ ONLY', 'BEGIN')), /read-only/);
  assert.throws(() => validateUnit05Source(unit05.replaceAll('r.expected_index', 'r.modified_index')), /exact target index/);
  assert.throws(() => validateUnit05Source(unit05.replaceAll('i.indclass', '/* removed */')), /missing indclass/);
  assert.throws(() => validateUnit05Source(unit05.replace('target_oid IS DISTINCT FROM target_conindid', 'TRUE')), /exact target index/);
  assert.throws(() => validateUnit05Source(unit05.replace('actual_child_names IS DISTINCT FROM r.expected_child_cols', 'TRUE')), /ordered FK attributes/);
  assert.throws(() => validateUnit05Source(unit05.replaceAll("x.v IS DISTINCT FROM 'text'", 'FALSE')), /attribute types/);
  assert.throws(() => validateUnit05Source(unit05.replaceAll('actual_ops IS DISTINCT FROM ARRAY', 'FALSE')), /operator\/collation/);
  assert.throws(() => validateUnit05Source(unit05.replace("WHERE (d.classid,d.objid", "WHERE d.deptype IN ('a','i') AND (d.classid,d.objid")), /broad dependency/);
  assert.equal(validateUnit05Source(unit05), true);
});

test('Unit06 atomic contract rejects non-transactional and non-enforcing mutations', () => {
  assert.match(unit06, /^BEGIN;/m);
  assert.match(unit06, /COMMIT;/);
  assert.match(unit06, /expected relation missing/);
  assert.match(unit06, /expected_validated := \(phase = 2\)/);
  assert.equal((unit06.match(/VALIDATE CONSTRAINT/g) || []).length, 20);
  assert.notEqual(unit06.replace('BEGIN;', 'BEGIN'), unit06);
  assert.equal(validateUnit06Source(unit06, { unit01, unit02, unit03, canonical }), true);
  assert.throws(() => validateUnit06Source(unit06.replace('BEGIN;', 'BEGIN')), /transaction boundary/);
  assert.throws(() => validateUnit06Source(unit06.replace('exact parent or child mismatch', 'removed prerequisite')), /relationship contract|mismatch exception/);
  assert.throws(() => validateUnit06Source(unit06.replace("EXECUTE 'ALTER TABLE public.eazinvoice_ledger_accounts VALIDATE CONSTRAINT a3_ledger_accounts_company_fk';", ''),), /incomplete/);
  const triggerMutation = unit06.replaceAll('a3_financial_source_authority_ct', 'removed_trigger');
  assert.notEqual(triggerMutation, unit06);
  assert.throws(() => validateUnit06Source(triggerMutation), /trigger contract|associated constraint/);
  assert.throws(() => validateUnit06Source(unit06.replace('conindid', 'removed_index_identity')), /exact relationship/);
  assert.throws(() => validateUnit06Source(unit06.replace('pg_index', 'pg_class_index_removed')), /exact relationship/);
  assert.throws(() => validateUnit06Source(unit06.replaceAll('expected_parent_oid', 'removed_parent_oid')), /exact relationship|enforcing relation identity/);
  assert.throws(() => validateUnit06Source(unit06.replaceAll('expected_child_types', 'removed_child_types').replaceAll('expected_parent_types', 'removed_parent_types')), /relationship contract|attribute-type predicate/);
  assert.throws(() => validateUnit06Source(unit06.replaceAll('tgdeferrable', 'removed_deferrable')), /trigger catalog|internal FK trigger contract/);
  assert.throws(() => validateUnit06Source(unit06.replaceAll('tgattr', 'removed_column_identity')), /trigger catalog|internal FK trigger contract/);
  assert.throws(() => validateUnit06Source(unit06.replace('Unit06 execution blocked: trusted historical-audit and Unit05 dependency-reconciliation receipt is required', 'removed blocker')), /execution lockout|trusted prerequisite/);
  assert.throws(() => validateUnit06Source(unit06.replace('expected_child_types,expected_parent_types', 'expected_types')), /relationship contract/);
  assert.throws(() => validateUnit06Source(unit06.replaceAll('company_parent_pair_uq', 'wrong_company_index')), /canonical backing/);
  assert.throws(() => validateUnit06Source(unit06, { unit01: unit01.replace('a3_ledger_accounts_company_business_fk','wrong'), unit02, canonical }), /source comparison/);
  assert.throws(() => validateUnit06Source(unit06.replace('c.conrelid=expected_child_oid','TRUE'), { unit01, unit02, unit03, canonical }), /independent relation binding/);
  assert.throws(() => validateUnit06Source(unit06.replace('tr.tgrelid=expected_trigger_relation_oid','TRUE'), { unit01, unit02, unit03, canonical }), /independent relation binding/);
  assert.throws(() => validateUnit06Source(unit06.replaceAll('associated_constraint','removed_association'), { unit01, unit02, unit03, canonical }), /independent relation binding/);
  const lockout = unit06.replace("RAISE EXCEPTION 'Unit06 execution blocked: trusted historical-audit and Unit05 dependency-reconciliation receipt is required';", "NULL; -- RAISE EXCEPTION 'Unit06 execution blocked: trusted historical-audit and Unit05 dependency-reconciliation receipt is required';");
  assert.notEqual(lockout, unit06);
  assert.throws(() => validateUnit06Source(lockout), /execution lockout/);
  const childOrder = unit06.replace('actual_child IS DISTINCT FROM r.child_columns', 'false');
  assert.notEqual(childOrder, unit06);
  assert.throws(() => validateUnit06Source(childOrder), /ordered child attributes/);
  const wrongPhase = unit06.replace('IF phase = 1 THEN', 'IF phase = 2 THEN -- IF phase = 1 THEN');
  assert.notEqual(wrongPhase, unit06);
  assert.throws(() => validateUnit06Source(wrongPhase), /phase one/);
  const duplicate = unit06.replace('a3_ledger_entry_account_company_fk', 'a3_ledger_entry_transaction_company_fk');
  assert.notEqual(duplicate, unit06);
  assert.throws(() => validateUnit06Source(duplicate), /exactly twenty distinct/);
  assert.throws(() => validateUnit06Source(unit06, { unit01, unit02, unit03: unit03.replace('FOREIGN KEY(company_id,financial_event_id)', 'FOREIGN KEY(company_id,id)'), canonical }), /source relationship mismatch/);
});

test('cumulative register rejects duplicates, unsupported statuses and missing evidence', () => {
  assert.equal(validateA3ClosureRegister(register), true);
  const duplicate = structuredClone(register); duplicate.entries.push(structuredClone(register.entries[0]));
  assert.throws(() => validateA3ClosureRegister(duplicate), /duplicate/);
  const unsupported = structuredClone(register); unsupported.entries[0].status = 'closed';
  assert.throws(() => validateA3ClosureRegister(unsupported), /unsupported/);
  const missing = structuredClone(register); delete missing.entries[0].evidence;
  assert.throws(() => validateA3ClosureRegister(missing), /missing evidence/);
});

test('Unit06 places phase-two relationship assertions after all twenty validation operations', () => {
  for (const name of ['a3_journal_event_company_fk','a3_financial_event_journal_company_fk']) assert.match(unit06, new RegExp(name));
  const firstValidate = unit06.indexOf('EXECUTE \'ALTER TABLE');
  const assertion = unit06.indexOf('END IF;', unit06.lastIndexOf('EXECUTE'));
  assert.ok(firstValidate >= 0 && assertion > firstValidate);
  assert.equal((unit06.match(/VALIDATE CONSTRAINT/g) || []).length, 20);
});

test('Unit06 rejects meaningless historical source input', () => {
  assert.equal(validateUnit06Source(unit06, { unit01, unit02, unit03, canonical, historical }), true);
  const mutated = 'meaningless text';
  assert.notEqual(mutated, historical);
  assert.throws(() => validateUnit06Source(unit06, { unit01, unit02, unit03, canonical, historical: mutated }), /historical source/);
});

test('Unit06 rejects nonexistent validation identity', () => {
  const mutated = unit06.replace('a3_ledger_entry_account_company_fk\';', 'a3_nonexistent_company_fk\';');
  assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, { unit01, unit02, unit03, canonical, historical }), /operation identity|exactly twenty/);
});

test('Unit06 rejects changed expected attribute type', () => {
  const mutated = unit06.replace("ARRAY['text','text']::text[],'a3_ledger_transactions_company_id_uq'", "ARRAY['bigint','text']::text[],'a3_ledger_transactions_company_id_uq'");
  assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, { unit01, unit02, unit03, canonical, historical }), /source|type|relationship/);
});

test('Unit06 rejects target relation or ordered-key drift', () => {
  const mutated = canonical.replace('CONSTRAINT company_parent_pair_uq UNIQUE (id, business_id)', 'CONSTRAINT company_parent_pair_uq UNIQUE (business_id, id)');
  assert.notEqual(mutated, canonical);
  assert.throws(() => validateUnit06Source(unit06, { unit01, unit02, unit03, canonical: mutated, historical }), /target identity/);
});

test('Unit06 rejects removed child type enforcement', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('actual_child_types IS DISTINCT FROM r.expected_child_types', 'false');
  assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /attribute-type predicate/);
});

test('Unit06 rejects inert relationship mismatch handling', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace("RAISE EXCEPTION 'Unit06 exact parent or child mismatch %',r.constraint_name;", "NULL; -- Unit06 exact parent or child mismatch");
  assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /mismatch exception/);
});

test('Unit06 rejects duplicated historical source identity', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = historical.map(h => ({ ...h, path: historical[0].path }));
  assert.notDeepEqual(mutated.map(h => h.path), historical.map(h => h.path));
  assert.throws(() => validateUnit06Source(unit06, { ...sourceInputs, historical: mutated }), /historical source set/);
});

test('Unit06 rejects removed associated constraint name predicate', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('c.conname=t.expected_constraint_name', 'TRUE'); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /associated constraint/);
});

test('Unit06 rejects removed associated constraint deferral predicate', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('c.condeferrable=t.expected_deferrable', 'TRUE'); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /associated constraint/);
});

test('Unit06 rejects removed internal FK-trigger assertion block', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('RI_FKey_check_ins', 'removed_internal_trigger'); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /internal FK trigger contract/);
});

test('Unit06 rejects aggregate-only internal trigger verification', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace(/FOR fk_role IN SELECT[\s\S]*?END LOOP;\s*SELECT count\(\*\) INTO internal_count[\s\S]*?END IF;/, "IF internal_count<>4 THEN RAISE EXCEPTION 'Unit06 internal FK trigger contract mismatch %',r.constraint_name; END IF;");
  assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /internal FK trigger contract/);
});

test('Unit06 rejects incorrect internal trigger function contract', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('RI_FKey_check_ins', 'RI_FKey_wrong_ins'); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /internal FK trigger contract/);
});

test('Unit06 rejects missing internal trigger role cardinality', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('role_count<>1', 'role_count<>2'); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /internal FK trigger contract/);
});

test('Unit06 rejects missing internal trigger deferral enforcement', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('AND tr.tgdeferrable=fk_role.expected_deferrable AND tr.tginitdeferred=fk_role.expected_deferred', ''); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /internal FK trigger contract/);
});

test('Unit06 rejects PostgreSQL trigger mask drift', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace("'RI_FKey_check_ins',5", "'RI_FKey_check_ins',7"); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /trigger masks/);
});

test('Unit06 rejects missing opposite relation enforcement', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('AND tr.tgconstrrelid=fk_role.expected_constr_relation', ''); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /internal FK trigger contract/);
});

test('Unit06 rejects unsupported partitioned relationship guard removal', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replaceAll("t.relkind='r' AND NOT t.relispartition", "t.relkind IN ('r','p')"); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /partitioned relationship guard/);
});

test('Unit06 rejects internal cardinality scoped only to internal triggers', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace('WHERE tgconstraint=constraint_oid;', "WHERE tgconstraint=constraint_oid AND tgisinternal;"); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /four-role trigger inventory/);
});

test('Unit06 rejects inherited FK constraint guard removal', () => {
  assert.equal(validateUnit06Source(unit06, sourceInputs), true);
  const mutated = unit06.replace("AND c.conparentid=0", ''); assert.notEqual(mutated, unit06);
  assert.throws(() => validateUnit06Source(mutated, sourceInputs), /inherited FK constraint guard/);
});

test('closure validator rejects fabricated completion and validates repository-relative evidence', async () => {
  const valid = structuredClone(register);
  const entry = valid.entries.find(e => e.id === 'C1-R05');
  entry.evidence = { type: 'source', path: 'docs/EAZINVOICE-AUTHORITATIVE-ARCHITECTURE-SOURCE-INVENTORY.json', sha256: 'REPLACE', requirementId: 'C1-R05', method: 'offline hash verification', result: 'PASS' };
  const crypto = await import('node:crypto');
  entry.evidence.sha256 = crypto.createHash('sha256').update(fs.readFileSync('docs/EAZINVOICE-AUTHORITATIVE-ARCHITECTURE-SOURCE-INVENTORY.json')).digest('hex').toUpperCase();
  assert.equal(validateEvidence(entry.evidence, 'C1-R05'), true);
  entry.status = 'complete-offline';
  assert.throws(() => validateA3ClosureRegister(valid), /unsupported completion classification/);
  const fabricated = structuredClone(valid); fabricated.entries.find(e => e.id === 'C1-R05').status = 'partial'; fabricated.entries.find(e => e.id === 'C1-R05').evidence = 'independent acceptance not performed';
  assert.equal(validateA3ClosureRegister(fabricated), true);
  const wrongId = structuredClone(valid); wrongId.entries.find(e => e.id === 'C1-R05').evidence.requirementId = 'C1-R06';
  assert.throws(() => validateEvidence(wrongId.entries.find(e => e.id === 'C1-R05').evidence, 'C1-R05'), /structured evidence/);
  const badHash = structuredClone(valid); badHash.entries.find(e => e.id === 'C1-R05').evidence.sha256 = '0'.repeat(64);
  assert.throws(() => validateEvidence(badHash.entries.find(e => e.id === 'C1-R05').evidence, 'C1-R05'), /hash mismatch/);
  const outside = structuredClone(valid); outside.entries.find(e => e.id === 'C1-R05').evidence.path = 'C:/Windows/win.ini';
  assert.throws(() => validateEvidence(outside.entries.find(e => e.id === 'C1-R05').evidence, 'C1-R05'), /structured evidence/);
  const wrongType = structuredClone(valid); wrongType.entries.find(e => e.id === 'C1-R05').evidence.type = 'database-claim';
  assert.throws(() => validateEvidence(wrongType.entries.find(e => e.id === 'C1-R05').evidence, 'C1-R05'), /structured evidence/);
});

const unit06Mutations = [
  ['incorrect UPDATE check mask', "'RI_FKey_check_upd',17", "'RI_FKey_check_upd',19", /exact four-role trigger inventory mismatch|trigger masks/],
  ['incorrect UPDATE action mask', "'RI_FKey_noaction_upd',17", "'RI_FKey_noaction_upd',19", /exact four-role trigger inventory mismatch|trigger masks/],
  ['incorrect DELETE action mask', "'RI_FKey_noaction_del',9", "'RI_FKey_noaction_del',17", /exact four-role trigger inventory mismatch|trigger masks/],
  ['incorrect owning relation orientation', 'expected_child_oid,expected_parent_oid,r.expected_deferrable', 'expected_parent_oid,expected_parent_oid,r.expected_deferrable', /exact four-role trigger inventory mismatch/],
  ['incorrect opposite relation orientation', 'expected_parent_oid,expected_child_oid,r.expected_deferrable', 'expected_child_oid,expected_child_oid,r.expected_deferrable', /exact four-role trigger inventory mismatch/],
  ['missing expected trigger role', "      ('referenced_delete_action','RI_FKey_noaction_del',9,expected_parent_oid,expected_child_oid,r.expected_deferrable,r.expected_deferred)\n", '', /internal FK trigger contract|exact four-role trigger inventory mismatch/],
  ['duplicate expected trigger role', "      ('referenced_delete_action','RI_FKey_noaction_del',9,expected_parent_oid,expected_child_oid,r.expected_deferrable,r.expected_deferred)", "      ('referenced_update_action','RI_FKey_noaction_del',9,expected_parent_oid,expected_child_oid,r.expected_deferrable,r.expected_deferred)", /exact four-role trigger inventory mismatch/],
  ['incorrect individual initial deferral', 'tr.tginitdeferred=fk_role.expected_deferred', 'tr.tginitdeferred=true', /internal FK trigger contract/],
  ['removed executable role mismatch exception', "RAISE EXCEPTION 'Unit06 internal FK trigger role mismatch %/%',r.constraint_name,fk_role.role_name;", "NULL; -- removed role mismatch exception", /internal FK trigger contract/],
  ['child-only ordinary-relation guard removal', "t.relname=r.child_relation AND t.relkind='r' AND NOT t.relispartition", "t.relname=r.child_relation AND t.relkind='r'", /ordinary relation guards/],
  ['parent-only ordinary-relation guard removal', "t.relname=r.parent_relation AND t.relkind='r' AND NOT t.relispartition", "t.relname=r.parent_relation AND t.relkind='r'", /ordinary relation guards/],
  ['incorrect application associated constraint type', 'c.contype=t.expected_constraint_type', 'TRUE', /associated constraint/],
  ['removed application associated constraint initial deferral predicate', 'c.condeferred=t.expected_deferred', 'TRUE', /associated constraint/]
];
for (const [name, from, to, expected] of unit06Mutations) {
  test(`Unit06 named mutation rejects ${name}`, () => {
    assert.equal(validateUnit06Source(unit06, sourceInputs), true);
    const mutated = unit06.replace(from, to);
    assert.notEqual(mutated, unit06);
    assert.throws(() => validateUnit06Source(mutated, sourceInputs), expected);
  });
}

test('Unit06 child and parent relation guards mutate independently', () => {
  const child = unit06.replace("t.relname=r.child_relation AND t.relkind='r' AND NOT t.relispartition", "t.relname=r.child_relation AND t.relkind='r'");
  const parent = unit06.replace("t.relname=r.parent_relation AND t.relkind='r' AND NOT t.relispartition", "t.relname=r.parent_relation AND t.relkind='r'");
  assert.notEqual(child, unit06);
  assert.notEqual(parent, unit06);
  assert.notEqual(child, parent);
  assert.match(child, /t\.relname=r\.parent_relation AND t\.relkind='r' AND NOT t\.relispartition/);
  assert.match(parent, /t\.relname=r\.child_relation AND t\.relkind='r' AND NOT t\.relispartition/);
  assert.throws(() => validateUnit06Source(child, sourceInputs), /ordinary relation guards/);
  assert.throws(() => validateUnit06Source(parent, sourceInputs), /ordinary relation guards/);
});
