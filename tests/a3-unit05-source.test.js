import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateUnit05Source } from '../scripts/a3-unit05-source-verifier.mjs';

const path='database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql';
const source=fs.readFileSync(path,'utf8').replace(/\r\n/g,'\n');

test('Unit05 baseline passes exact bounded source contract',()=>assert.equal(validateUnit05Source(source),true));

const mutations=[
 ['incorrect legacy presence expectation',"r.legacy_contract='EXPECTED_PRESENT'","r.legacy_contract='EXPECTED_ABSENT'",/legacy presence/],
 ['incorrect legacy absence expectation',"r.legacy_contract='EXPECTED_ABSENT'","r.legacy_contract='EXPECTED_PRESENT'",/legacy presence/],
 ['incorrect legacy parent relation','c.confrelid=expected_parent_oid','c.confrelid=expected_child_oid',/exact legacy\/replacement relation/],
 ['incorrect legacy ordered attributes','actual_child_names IS DISTINCT FROM','actual_child_names IS NOT DISTINCT FROM',/ordered attribute/],
 ['incorrect legacy attribute type',"x.v IS DISTINCT FROM 'text'","x.v IS DISTINCT FROM 'varchar'",/normalized type/],
 ['incorrect legacy deferral or validation stage','r.legacy_validated','removed_legacy_validation',/legacy validation/],
 ['incorrect replacement parent relation','c.confrelid=expected_parent_oid','c.confrelid=expected_child_oid',/exact legacy\/replacement relation/],
 ['incorrect replacement referenced index','target_oid IS DISTINCT FROM target_conindid','target_oid IS NOT DISTINCT FROM target_conindid',/replacement target/],
 ['incorrect index key order','target_key IS DISTINCT FROM (SELECT ARRAY','target_key IS NOT DISTINCT FROM (SELECT ARRAY',/replacement target/],
 ['incorrect operator class','actual_ops IS DISTINCT FROM ARRAY','actual_ops IS NOT DISTINCT FROM ARRAY',/replacement target/],
 ['incorrect collation','actual_colls IS DISTINCT FROM ARRAY','actual_colls IS NOT DISTINCT FROM ARRAY',/replacement target/],
 ['incorrect index uniqueness or validity','i.indisunique AND i.indisvalid','i.indisunique AND NOT i.indisvalid',/replacement target/],
  ['missing mandatory outgoing dependency','missing AS (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual)','missing_wrong AS (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual)',/dependency/],
  ['unexpected outgoing dependency','unexpected AS (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)','unexpected_wrong AS (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)',/dependency/],
  ['missing mandatory incoming dependency','missing AS (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual)','missing_wrong AS (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual)',/remaining enforcement/],
  ['unexpected incoming dependency','unexpected AS (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)','unexpected_wrong AS (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)',/remaining enforcement/],
 ['incorrect dependency object sub-ID','v.object_subid AS objsubid','1 AS objsubid',/dependency/],
 ['incorrect dependency type','v.dependency_type::"char" AS deptype','"n"::"char" AS deptype',/dependency/],
 ['removed executable mismatch rejection','c.conrelid=expected_child_oid','c.conrelid=expected_parent_oid',/relation identity/],
 ['removed read-only transaction restriction','BEGIN READ ONLY;','BEGIN;',/read-only/],
 ['removed statement timeout','SET LOCAL statement_timeout=\'10s\';','SET LOCAL statement_timeout=\'0\';',/read-only bounded/],
 ['introduced destructive SQL','SELECT c.conrelid','DELETE FROM pg_constraint; SELECT c.conrelid',/destructive/]
 ,['adversarial historical action contract',"ARRAY['journal_id']::text[],ARRAY['id']::text[],false,false,true,'a','c','NONE',true","ARRAY['journal_id']::text[],ARRAY['id']::text[],false,false,true,'a','a','NONE',true",/historical relationship action/]
  ,['adversarial incoming cardinality','(SELECT count(*) FROM expected)<>32','(SELECT count(*) FROM expected)<>1',/remaining enforcement/]
  ,['adversarial removed outgoing rejection',"RAISE EXCEPTION 'A3 reconciliation blocked: exact outgoing dependency multiset mismatch'","NULL; PERFORM 'outgoing dependency'",/dependency/]
  ,['duplicate outgoing dependency','unexpected AS (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)','unexpected_wrong AS (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)',/dependency/]
  ,['duplicate incoming trigger role','HAVING count(x.trigger_oid)<>v.expected_count','HAVING count(x.trigger_oid)<v.expected_count',/remaining enforcement/]
  ,['incorrect trigger function namespace','pn.nspname=v.namespace','pn.nspname=\'public\'',/remaining enforcement/]
  ,['unsupported partitioned structure','h.inhparent IN (expected_child_oid,expected_parent_oid)','false',/remaining enforcement/]
  ,['removed execution lockout',"BEGIN READ ONLY;","BEGIN MUTATION;",/read-only/]
];
for(const [name,from,to,error] of mutations){
 test(`Unit05 mutation rejects ${name}`,()=>{
   assert.equal(validateUnit05Source(source),true);
   const mutated=name.includes('mandatory incoming') || name==='unexpected incoming dependency' ? source.slice(0,source.indexOf('WITH roles AS'))+source.slice(source.indexOf('WITH roles AS')).replace(from,to) : (name.includes('attribute type') || name.includes('deferral or validation') || name.includes('dependency') || name.includes('trigger') || name.includes('partitioned') || name.includes('historical') || name.includes('index key order')) ? source.replaceAll(from,to) : source.replace(from,to);
   assert.notEqual(mutated,source);
   assert.throws(()=>validateUnit05Source(mutated),error);
 });
}

// Independent symbolic fixture: compare multiplicities, not set membership.
const raw = JSON.parse(fs.readFileSync('docs/EAZINVOICE-WP01-U05-FK-CONTRACT-HISTORICAL-VERIFIED-V1.0.json','utf8')).present_relationships.flatMap(r=>r.outgoing_dependencies);
const fields=['classid','objid','objsubid','refclassid','refobjid','refobjsubid','deptype'];
const tuple=d=>JSON.stringify(fields.map(k=>d[k]));
function equalMultiset(a,b) {
 const counts=new Map();
 for(const d of a) counts.set(tuple(d),(counts.get(tuple(d))??0)+1);
 for(const d of b) counts.set(tuple(d),(counts.get(tuple(d))??0)-1);
 return [...counts.values()].every(n=>n===0);
}
for(const [i,d] of raw.entries()) test(`OUT40 declaration ${i+1}: count-preserving substitution`,()=>{
 const pattern=new RegExp(`^    \\(${i+1}::integer,.*$`,'m');
 const row=source.match(pattern)?.[0]; assert.ok(row);
 const altered=row.replace(`'${d.deptype}'::text)`, `'${d.deptype==='a'?'n':'a'}'::text)`);
 assert.notEqual(altered,row);
 assert.throws(()=>validateUnit05Source(source.replace(row,altered)),/outgoing dependency/);
 const fixture=structuredClone(raw); fixture[i].deptype=d.deptype==='a'?'n':'a';
 assert.equal(equalMultiset(raw,fixture),false);
});
test('OUT40 independent multiset fixture rejects missing duplicate and sub-ID substitution',()=>{
 assert.equal(equalMultiset(raw,[...raw].reverse()),true);
 assert.equal(equalMultiset(raw,raw.slice(1)),false);
 assert.equal(equalMultiset(raw,[...raw,raw[0]]),false);
 assert.equal(equalMultiset(raw,[...raw.slice(1),raw[1]]),false);
 assert.equal(equalMultiset(raw,[{...raw[0],objsubid:1},...raw.slice(1)]),false);
});
for(const [name,from,to] of [
 ['disconnected declarations','FROM declarations v','FROM declarations v WHERE false'],
 ['circular expected','v.object_subid AS objsubid','replacement_child[1] AS objsubid'],
 ['disabled rejection','OR mismatch IS DISTINCT FROM false','OR false'],
 ['filtered observed','WHERE (d.classid,d.objid) IN','WHERE d.objsubid=0 AND (d.classid,d.objid) IN'],
 ['ambiguous resolution','HAVING count(x.declaration_id)<>1','HAVING count(x.declaration_id)<1']
]) test(`OUT40 ${name}`,()=>{const m=source.replace(from,to);assert.notEqual(m,source);assert.throws(()=>validateUnit05Source(m),/outgoing dependency/);});

test('OUT40 source missing and duplicate typed rows rejected',()=>{
 const row=source.match(/^    \(1::integer,.*$/m)[0];
 for(const m of [source.replace(row+'\n',''),source.replace(row,row+'\n'+row)]) {assert.notEqual(m,source);assert.throws(()=>validateUnit05Source(m),/outgoing dependency/);}
});

const approved=JSON.parse(fs.readFileSync('docs/EAZINVOICE-WP01-U05-FK-CONTRACT-HISTORICAL-VERIFIED-V1.0.json','utf8')).present_relationships;
for(const [key,rows,field] of [['roles',approved.flatMap(r=>r.trigger_roles),'event_mask'],['incoming',approved.flatMap(r=>r.incoming_dependencies),'objsubid']]) {
 for(const [i,row] of rows.entries()) test(`${key} ${i+1} count-preserving substitution`,()=>{
  const delimiter='$'+key+'$'; const parts=source.split(delimiter); const changed=JSON.parse(parts[1]); changed[i][field]=999;
  assert.equal(changed.length,rows.length); assert.notDeepEqual(changed[i],row);
  parts[1]=JSON.stringify(changed); assert.throws(()=>validateUnit05Source(parts.join(delimiter)),/declaration drift/);
 });
}
for(const [i,r] of approved.entries()) for(const field of ['pf','pp','ff','child_nullable','parent_nullable']) test(`semantics ${i+1} ${field} substitution`,()=>{
 const parts=source.split('$sem$'); const rows=JSON.parse(parts[1]); rows[i][field][0]=typeof rows[i][field][0]==='boolean'?!rows[i][field][0]:999;
 parts[1]=JSON.stringify(rows); assert.throws(()=>validateUnit05Source(parts.join('$sem$')),/declaration drift/);
});
for(const [from,to] of [["IF mismatch IS DISTINCT FROM false THEN RAISE EXCEPTION 'A3 fixed trigger or incoming dependency mismatch'","IF false THEN RAISE EXCEPTION 'A3 fixed trigger or incoming dependency mismatch'"],["WHERE d.refclassid='pg_catalog.pg_constraint'::regclass","WHERE d.objsubid=0 AND d.refclassid='pg_catalog.pg_constraint'::regclass"],['t.tgconstrindid','t.tgrelid']]) test('remaining enforcement mutation '+from,()=>{const m=source.replace(from,to);assert.notEqual(m,source);assert.throws(()=>validateUnit05Source(m),/remaining enforcement/);});

// R6: mutate the actual executable rows, not merely nearby strings.
for (const [name,from,to] of [
 ['contradictory legacy declaration',"'a','a','EXPECTED_ABSENT',true)","'a','a','EXPECTED_PRESENT',true)"],
 ['replacement CASCADE',"false,false,false,'a','a','EXPECTED_PRESENT',true)","false,false,false,'a','c','EXPECTED_PRESENT',true)"],
 ['actual lockout removal',"RAISE EXCEPTION 'A3 candidate is NOT APPROVED and cannot execute';",'NULL;'],
 ['absent identity substitution',"('eazinvoice_ledger_entries','eazinvoice_ledger_entries_transaction_id_fkey'),","('eazinvoice_ledger_entries','eazinvoice_ledger_entries_wrong_fkey'),"]
]) test('R6 '+name,()=>{const m=source.replace(from,to);assert.notEqual(m,source);assert.throws(()=>validateUnit05Source(m));});

// R6-T01: independent model of PostgreSQL array equality (arrayfuncs.c array_eq)
// and ordered vector normalization. These fixtures do not execute SQL.
function arrayEqual(a,b) {
 return a!==null && b!==null && a.lower===b.lower && a.values.length===b.values.length && a.values.every((v,i)=>Object.is(v,b.values[i]));
}
function indexKeysMatch(observed,expected) {
 if (!observed || !expected || !expected.length || [...observed.values,...expected].some(v=>!Number.isInteger(v)||v<=0) || new Set(expected).size!==expected.length) return false;
 return arrayEqual({lower:1,values:[...observed.values]},{lower:1,values:expected});
}
test('T01 zero-based vector differs before normalization',()=>{
 assert.equal(arrayEqual({lower:0,values:[2,5]},{lower:1,values:[2,5]}),false);
 assert.equal(indexKeysMatch({lower:0,values:[2,5]},[2,5]),true);
});
for(const [name,observed,expected,result] of [
 ['ordered',[2,5],[2,5],true],['reversed',[5,2],[2,5],false],
 ['missing',[2],[2,5],false],['additional',[2,5,7],[2,5],false],
 ['duplicate',[2,2],[2,5],false],['null key',[2,null],[2,5],false],
 ['expression key',[2,0],[2,5],false],['unresolved expected',[2,5],[2,null],false],
 ['absent vector',null,[2,5],false]
]) test('T01 independent fixture '+name,()=>assert.equal(indexKeysMatch(observed===null?null:{lower:0,values:observed},expected),result));
// Local structural assertions are independent of the verifier skeleton digest.
function checkIndexPath(sql) {
 const normalized=/ARRAY\(SELECT k\.attnum::int2\s+FROM pg_catalog\.unnest\(i\.indkey::smallint\[\]\) WITH ORDINALITY AS k\(attnum,ord\)\s+ORDER BY k\.ord\)::int2\[\]\s+INTO target_oid,target_rel,target_key/;
 assert.match(sql,normalized);
 const comparison="target_key IS DISTINCT FROM (SELECT ARRAY(SELECT a.attnum::int2 FROM pg_attribute a WHERE a.attrelid=target_rel AND a.attname=ANY(r.expected_parent_cols) ORDER BY array_position(r.expected_parent_cols,a.attname)))";
 assert.ok(sql.includes('IF '+comparison+" THEN RAISE EXCEPTION 'A3 reconciliation blocked: target key order"));
 assert.ok(sql.includes('OR '+comparison+" THEN\n      RAISE EXCEPTION 'A3 reconciliation blocked: no valid unique target"));
 assert.match(sql,/i\.indnkeyatts=cardinality\(r\.expected_parent_cols\) AND i\.indnatts=cardinality\(r\.expected_parent_cols\)/);
 assert.match(sql,/i\.indpred IS NULL AND i\.indexprs IS NULL AND i\.indnullsnotdistinct IS FALSE/);
}
test('T01 actual ordered normalization and rejection paths',()=>checkIndexPath(source));
for(const [name,from,to] of [
 ['remove ordering','ORDER BY k.ord)::int2[]',')::int2[]'],
 ['remove ordinality','WITH ORDINALITY AS k(attnum,ord)','AS k(attnum)'],
 ['unordered expected','ORDER BY array_position(r.expected_parent_cols,a.attname))) THEN RAISE EXCEPTION','ORDER BY a.attnum)) THEN RAISE EXCEPTION'],
 ['disable first rejection','IF target_key IS DISTINCT FROM','IF target_key IS NOT DISTINCT FROM'],
 ['disable second rejection','OR target_key IS DISTINCT FROM','OR target_key IS NOT DISTINCT FROM'],
 ['allow expression','i.indexprs IS NULL','i.indexprs IS NOT NULL'],
 ['allow included key','i.indnatts=cardinality(r.expected_parent_cols)','i.indnatts>=cardinality(r.expected_parent_cols)']
]) test('T01 structural mutation '+name,()=>{const m=source.replace(from,to);assert.notEqual(m,source);assert.throws(()=>checkIndexPath(m));});
