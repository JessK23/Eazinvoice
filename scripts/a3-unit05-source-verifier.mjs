import fs from 'node:fs';
import crypto from 'node:crypto';
import { compileUnit05Contract, CONTRACT_PATH, renderUnit05OutgoingRows, renderUnit05Remaining } from './a3-unit05-contract-compiler.mjs';

// Parse only the executable VALUES blocks; never accept disconnected text.
export function validateRelationships(source, contract) {
  const block = source.match(/FOR r IN SELECT \* FROM \(VALUES\n([\s\S]*?)\n  \) r\(relation_name,legacy_name,replacement_name,/);
  const absentBlock = source.match(/FOR r IN SELECT \* FROM \(VALUES\n([\s\S]*?)\n  \) v\(relation_name,constraint_name\) LOOP/);
  // The second regex may start at the first loop: isolate the final VALUES body.
  const absentRows = absentBlock?.[1].split('FOR r IN SELECT * FROM (VALUES\n').at(-1);
  if (!block || !absentRows) throw new Error('Unit05 executable relationship inventory missing');
  const rows = block[1].split(/,\n/);
  const seen = new Set();
  const action = {'NO ACTION':'a','CASCADE':'c','RESTRICT':'r','SET NULL':'n','SET DEFAULT':'d'};
  const pattern = /^    \('([^']+)',(NULL|'[^']+'),'([^']+)','([^']+)','([^']+)',ARRAY\[([^\]]+)\]::text\[\],ARRAY\[([^\]]+)\]::text\[\],(true|false),(true|false),(true|false),'([a-z])','([a-z])','([^']+)',(true|false)\)$/;
  const cols = x => x.split(',').map(v=>v.slice(1,-1));
  for (const row of rows) {
    const m = pattern.exec(row);
    if (!m) throw new Error('Unit05 relationship row arity or syntax mismatch');
    const c = contract.present.find(x=>x.constraint_name===m[3] && x.child_relation===m[1]);
    if (!c || seen.has(m[3])) throw new Error('Unit05 exact eight-present relationship inventory mismatch');
    seen.add(m[3]);
    const legacy = m[2]==='NULL'?null:m[2].slice(1,-1);
    const candidates = [...contract.present,...contract.absent].filter(x=>x.child_relation===c.child_relation && x.parent_relation===c.parent_relation && x.constraint_name!==c.constraint_name && !x.constraint_name.startsWith('a3_'));
    const expectedLegacy = c.constraint_name.startsWith('a3_')?candidates[0]:null;
    const presence = expectedLegacy ? (contract.absent.includes(expectedLegacy)?'EXPECTED_ABSENT':'EXPECTED_PRESENT'):'NONE';
    if (legacy!==(expectedLegacy?.constraint_name??null) || m[13]!==presence || (presence==='EXPECTED_PRESENT' && m[14]!==String(expectedLegacy.validation_state==='VALID'))) throw new Error('Unit05 legacy presence contract mismatch');
    if (m[4]!==c.parent_relation || m[5]!==c.supporting_index_name || JSON.stringify(cols(m[6]))!==JSON.stringify(c.child_attributes) || JSON.stringify(cols(m[7]))!==JSON.stringify(c.parent_attributes) || m[8]!==String(c.deferrable) || m[9]!==String(c.initially_deferred) || m[10]!==String(c.validation_state==='VALID') || m[11]!==action[c.update_action] || m[12]!==action[c.delete_action]) throw new Error('Unit05 historical relationship action or relationship contract mismatch');
  }
  if (seen.size!==contract.present.length) throw new Error('Unit05 exact eight-present relationship inventory mismatch');
  const absent = absentRows.split(/,\n/).map(row=>{const m=/^    \('([^']+)','([^']+)'\)$/.exec(row); if(!m) throw new Error('Unit05 expected-absent row syntax mismatch'); return m[1]+':'+m[2];});
  const expectedAbsent=contract.absent.map(c=>c.child_relation+':'+c.constraint_name);
  if (JSON.stringify(absent.sort())!==JSON.stringify(expectedAbsent.sort())) throw new Error('Unit05 expected-absent relationship inventory mismatch');
  return true;
}

// Independently parse every typed row, then pin the reviewed control-flow skeleton.
export function validateOutgoing(source, contract) {
  const normalized = source.replace(/\r\n/g, '\n');
  const prefix = "-- Batch A3 Unit 05: read-only restrictive catalog reconciliation.\n-- Candidate only. No object removal, CASCADE, ALTER, or catalog mutation.\nBEGIN READ ONLY;\nSET LOCAL statement_timeout='10s';\nDO $$ BEGIN\n  RAISE EXCEPTION 'A3 candidate is NOT APPROVED and cannot execute';\nEND $$;\n";
  if (!normalized.startsWith(prefix)) throw new Error('Unit05 read-only execution lockout prefix mismatch');
  const block = normalized.slice(prefix.length).match(/^DO \$\$[\s\S]*?END \$\$;\n/)?.[0];
  if (!block) throw new Error('Unit05 outgoing dependency block missing');
  const rows = block.match(/WITH declarations AS \(SELECT \* FROM \(VALUES\n([\s\S]*?)\n  \) AS v/)?.[1];
  if (!rows) throw new Error('Unit05 outgoing dependency declarations missing');
  const pattern = /^    \((\d+)::integer,'([^']+)'::text,'([^']+)'::text,(\d+)::integer,'([^']+)'::text,'([^']+)'::text,'([^']+)'::text,'([^']+)'::text\)$/;
  const parsed = rows.split(',\n').map((line,i)=> {
    const m=pattern.exec(line);
    if (!m || Number(m[1])!==i+1) throw new Error('Unit05 outgoing dependency row identity mismatch');
    return {classid:m[2],objid:m[3],objsubid:Number(m[4]),refclassid:m[5],refobjid:m[6],refobjsubid:m[7]==='0'?0:m[7],deptype:m[8]};
  });
  const raw=JSON.parse(fs.readFileSync(CONTRACT_PATH,'utf8')).present_relationships.flatMap(r=>r.outgoing_dependencies);
  if (parsed.length!==40 || JSON.stringify(parsed)!==JSON.stringify(raw.map(d=>({classid:d.classid,objid:d.objid,objsubid:d.objsubid,refclassid:d.refclassid,refobjid:d.refobjid,refobjsubid:d.refobjsubid,deptype:d.deptype}))) || rows!==renderUnit05OutgoingRows(contract)) throw new Error('Unit05 outgoing dependency declaration drift');
  if (crypto.createHash('sha256').update(block.replace(rows,'<ROWS>')).digest('hex') !== '77d5361dcf882679b1526f168dd2c25a721f3c45dd995ae845d54e040991768e') throw new Error('Unit05 outgoing dependency enforcement skeleton mismatch');
  if (/expected_outgoing|actual_outgoing|d\.refobjsubid=ANY\(replacement_(?:child|parent)\)/.test(normalized)) throw new Error('Unit05 obsolete outgoing dependency construction');
  if (!normalized.slice(prefix.length+block.length).startsWith("DO $$\nDECLARE r record; replacement_oid")) throw new Error("Unit05 unexpected executable section after outgoing dependency block");
  return true;
}

export function validateUnit05Source(source) {
  const contract = compileUnit05Contract(fs.readFileSync(CONTRACT_PATH));
  if (typeof source !== 'string' || !source.includes('BEGIN READ ONLY;') || !source.includes("SET LOCAL statement_timeout='10s';") || !/RAISE EXCEPTION\s+'A3 candidate is NOT APPROVED and cannot execute';/.test(source)) throw new Error('Unit05 read-only bounded transaction or execution lockout contract is incomplete');
  validateOutgoing(source, contract);
  const executable = source.replace(/--[^\r\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  if (/\b(?:ALTER|DROP|CREATE|TRUNCATE|DELETE|INSERT|UPDATE|GRANT|REVOKE|CASCADE)\b/i.test(executable)) throw new Error('Unit05 contains destructive or mutating SQL');
  if (!/COMMIT;\s*$/m.test(source.trim())) throw new Error('Unit05 transaction boundary is incomplete');
  validateRelationships(executable, contract);
  if (!/expected-absent constraint exists/.test(source) || !/c\.conname=r\.constraint_name/.test(source)) throw new Error('Unit05 expected-absent lookup is not executable');
  for (const token of ['pg_constraint','pg_depend','pg_class','pg_attribute','pg_index','pg_opclass','pg_collation','pg_am','classid','objid','objsubid','refclassid','refobjid','refobjsubid','deptype','conkey','confkey','conindid','convalidated','conparentid','indkey','indclass','indcollation','indoption','indnullsnotdistinct']) if (!new RegExp(`\\b${token}\\b`).test(source)) throw new Error(`Unit05 missing ${token}`);
  if (source.includes('deptype IN')) throw new Error('Unit05 uses a broad dependency exemption');
  if (!/legacy_contract/.test(executable) || !/EXPECTED_PRESENT/.test(executable) || !/EXPECTED_ABSENT/.test(executable) || !/UNRESOLVED_SOURCE_CONTRACT/.test(executable)) throw new Error('Unit05 independent legacy presence contract is missing');
  if (!/r\.legacy_contract='EXPECTED_PRESENT'/.test(executable) || !/r\.legacy_contract='EXPECTED_ABSENT'/.test(executable)) throw new Error('Unit05 legacy presence rejection is not executable');
  if (!/r\.legacy_contract='UNRESOLVED_SOURCE_CONTRACT'/.test(executable)) throw new Error('Unit05 unresolved legacy contract is not fail closed');
  if (!/r\.legacy_validated/.test(executable) || !/legacy_oid IS NOT NULL/.test(executable)) throw new Error('Unit05 independent legacy validation contract is missing');
  if (!/c\.conrelid=expected_child_oid/.test(executable) || !/c\.confrelid=expected_parent_oid/.test(executable)) throw new Error('Unit05 exact legacy/replacement relation identity is missing');
  if (!/actual_child_names IS DISTINCT FROM/.test(executable) || !/actual_parent_names IS DISTINCT FROM/.test(executable)) throw new Error('Unit05 ordered attribute contract is missing');
  if (!/actual_child_types/.test(executable) || !/actual_parent_types/.test(executable) || !/x\.v IS DISTINCT FROM 'text'/.test(executable)) throw new Error('Unit05 normalized type contract is missing');
  if (!/target_key IS DISTINCT FROM \(SELECT ARRAY/.test(executable) || !/target_oid IS DISTINCT FROM target_conindid/.test(executable) || !/actual_ops IS DISTINCT FROM ARRAY/.test(executable) || !/actual_colls IS DISTINCT FROM ARRAY/.test(executable) || !/i\.indisunique AND i\.indisvalid/.test(executable) || !/indisready/.test(executable) || !/indimmediate/.test(executable) || !/indpred IS NULL/.test(executable) || !/indexprs IS NULL/.test(executable)) throw new Error('Unit05 replacement target contract is incomplete');
  if (!/d\.classid,d\.objid,d\.objsubid,d\.refclassid,d\.refobjid,d\.refobjsubid,d\.deptype/.test(executable)) throw new Error('Unit05 dependency tuple contract is missing');
  validateRemaining(source, contract);
  if (!/r\.legacy_validated/.test(executable) || !/convalidated/.test(executable) || !/A3 reconciliation blocked: exact relation\/action identity/.test(source)) throw new Error('Unit05 stage-specific validation contract is incomplete');
  return true;
}

if (process.argv[1]?.endsWith('a3-unit05-source-verifier.mjs')) {
  validateUnit05Source(fs.readFileSync(process.argv[2], 'utf8'));
  process.stdout.write('A3_UNIT05_SOURCE_VALID\n');
}

function validateRemaining(source, contract) {
 const normalized=source.replace(/\r\n/g,'\n');
 const tail=normalized.slice(normalized.indexOf('DO $$\nDECLARE r record; replacement_oid'));
 const expected=renderUnit05Remaining(contract);
 for(const key of ['sem','roles','incoming']) {
   const delimiter='$'+key+'$'; const parts=tail.split(delimiter);
   if(parts.length!==3 || parts[1]!==JSON.stringify(expected[key])) throw new Error('Unit05 fixed '+key+' declaration drift');
 }
 const skeleton=tail.replace(/\$(sem|roles|incoming)\$[\s\S]*?\$\1\$/g,(_,key)=>'$'+key+'$<ROWS>$'+key+'$');
 if(crypto.createHash('sha256').update(skeleton).digest('hex')!=='44480eda7807d68960b427c607759072d6a810b80474d8a214649cdecb73af0f') throw new Error('Unit05 remaining enforcement skeleton mismatch');
}
