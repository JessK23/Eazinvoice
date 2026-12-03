import fs from 'node:fs';
import { validateUnit05Source as verifyUnit05 } from './a3-unit05-source-verifier.mjs';

export function validateUnit05Source(source) {
  if (typeof source !== 'string' || !source.includes('BEGIN READ ONLY;')) throw new Error('Unit05 must be read-only');
  const forbidden = /\b(?:ALTER|DROP|CREATE|TRUNCATE|DELETE|INSERT|UPDATE)\b/i;
  const executable = source.replace(/--.*$/gm, '');
  if (forbidden.test(executable)) throw new Error('Unit05 contains a mutation');
  for (const token of ['conindid','indkey','indclass','indcollation','indoption','indnullsnotdistinct','classid','objid','objsubid','refclassid','refobjid','refobjsubid','deptype']) {
    if (!source.includes(token)) throw new Error(`Unit05 missing ${token}`);
  }
  if (source.includes('deptype IN')) throw new Error('Unit05 uses a broad dependency exemption');
  if (!source.includes('r.expected_index') || !source.includes('target_oid IS DISTINCT FROM target_conindid') || !source.includes('SELECT conindid INTO target_conindid FROM pg_constraint WHERE oid=replacement_oid')) throw new Error('Unit05 does not bind the exact target index');
  if (!source.includes('actual_child_names IS DISTINCT FROM r.expected_child_cols') || !source.includes('actual_parent_names IS DISTINCT FROM r.expected_parent_cols')) throw new Error('Unit05 does not enforce ordered FK attributes');
  if (!source.includes("x.v IS DISTINCT FROM 'text'")) throw new Error('Unit05 does not enforce FK attribute types');
  if (!source.includes('replacement validation stage')) throw new Error('Unit05 does not enforce validation stage');
  if (!source.includes('actual_ops IS DISTINCT FROM ARRAY') || !source.includes('actual_colls IS DISTINCT FROM ARRAY') || !source.includes('a.attcollation') || !source.includes('array_position(r.expected_parent_cols')) throw new Error('Unit05 does not inspect exact operator/collation identities');
  if (!source.includes('i.indkey') || !source.includes('i.indclass') || !source.includes('i.indcollation') || !source.includes('i.indoption')) throw new Error('Unit05 omits exact index semantics');
  return verifyUnit05(source);
}

export function validateUnit06Source(source, sources = {}) {
  const executable = source
    .replace(/--[^\r\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const requireExecutable = (pattern, message) => {
    if (!pattern.test(executable)) throw new Error(message);
  };
  requireExecutable(/DO\s*\$\$\s*BEGIN\s*RAISE\s+EXCEPTION\s+'Unit06 execution blocked:/s, 'Unit06 execution lockout is not executable');
  requireExecutable(/FOR\s+phase\s+IN\s+1\.\.2\s+LOOP/s, 'Unit06 two-phase control flow is incomplete');
  requireExecutable(/expected_validated\s*:=\s*\(phase\s*=\s*2\)/, 'Unit06 expected validation state is not phase-bound');
  requireExecutable(/IF\s+phase\s*=\s*1\s+THEN/s, 'Unit06 validation branch is not phase one');
  const validationOps = [...executable.matchAll(/EXECUTE\s+'ALTER TABLE\s+public\.([a-z0-9_]+)\s+VALIDATE\s+CONSTRAINT\s+([a-z0-9_]+)';/gi)].map(m => `${m[1]}:${m[2]}`);
  if (validationOps.length !== 20 || new Set(validationOps).size !== 20) throw new Error('Unit06 validation set is incomplete: not exactly twenty distinct operations');
  const branchStart = executable.search(/IF\s+phase\s*=\s*1\s+THEN/s);
  const branchEnd = executable.indexOf('END IF;', branchStart);
  if (branchStart < 0 || branchEnd < 0 || validationOps.length !== [...executable.slice(branchStart, branchEnd).matchAll(/EXECUTE\s+'ALTER TABLE/g)].length) throw new Error('Unit06 validation operations escape the phase-one branch');
  requireExecutable(/actual_child\s+IS\s+DISTINCT\s+FROM\s+r\.child_columns/, 'Unit06 ordered child attributes are not enforced');
  requireExecutable(/actual_parent\s+IS\s+DISTINCT\s+FROM\s+r\.parent_columns/, 'Unit06 ordered parent attributes are not enforced');
  requireExecutable(/child_oid\s+IS\s+DISTINCT\s+FROM\s+expected_child_oid\s+OR\s+actual_parent_oid\s+IS\s+DISTINCT\s+FROM\s+expected_parent_oid/, 'Unit06 enforcing relation identity predicate is incomplete');
  requireExecutable(/actual_child_types\s+IS\s+DISTINCT\s+FROM\s+r\.expected_child_types\s+OR\s+actual_parent_types\s+IS\s+DISTINCT\s+FROM\s+r\.expected_parent_types/, 'Unit06 enforcing attribute-type predicate is incomplete');
  requireExecutable(/IF\s+constraint_oid\s+IS\s+NULL[\s\S]*?RAISE\s+EXCEPTION\s+'Unit06 exact parent or child mismatch %'/, 'Unit06 relationship mismatch exception is not enforcing');
  if (typeof source !== 'string' || !/^BEGIN;\s/m.test(source) || !/\bCOMMIT;\s*$/m.test(source.trim())) throw new Error('Unit06 transaction boundary is not atomic');
  if (!/SET LOCAL statement_timeout/.test(source)) throw new Error('Unit06 timeout prerequisite missing');
  if (!/Unit06 exact parent or child mismatch/.test(source) || !/Unit06 expected exactly one relationship/.test(source) || !/r\(child_relation,constraint_name,parent_relation,child_columns,parent_columns,expected_child_types,expected_parent_types,target_index,expected_deferrable,expected_deferred\)/.test(source)) throw new Error('Unit06 independent relationship contract missing');
  if ((executable.match(/VALIDATE CONSTRAINT/g) || []).length !== 20) throw new Error('Unit06 validation set is incomplete');
  if (!/convalidated/.test(source) || !/contype='f'/.test(source) || !/conindid/.test(source) || !/conmatchtype/.test(source) || !/confupdtype/.test(source) || !/confdeltype/.test(source) || !/expected_parent_oid/.test(source) || !/expected_child_types/.test(source) || !/expected_parent_types/.test(source) || !/pg_index/.test(source) || !/target_parent_oid IS DISTINCT FROM expected_parent_oid/.test(source)) throw new Error('Unit06 exact relationship enforcement is incomplete');
  for (const trigger of ['a3_posted_automatic_event_event_ct','a3_posted_automatic_event_journal_ct','a3_financial_source_authority_ct']) if (!source.includes(trigger)) throw new Error(`Unit06 trigger contract missing ${trigger}`);
  if (!/pg_trigger/.test(source) || !/pg_proc/.test(source) || !/tgenabled/.test(source) || !/tgtype/.test(source) || !/tgisinternal/.test(source) || !/tgconstraint/.test(source) || !/tgdeferrable/.test(source) || !/tginitdeferred/.test(source) || !/tgattr/.test(source) || !/format_type\(p\.prorettype/.test(source)) throw new Error('Unit06 trigger catalog enforcement missing');
  if (!/expected_constraint_name/.test(executable) || !/expected_constraint_type/.test(executable) || !/c\.conname=t\.expected_constraint_name/.test(executable) || !/c\.contype=t\.expected_constraint_type/.test(executable) || !/c\.condeferrable=t\.expected_deferrable/.test(executable) || !/c\.condeferred=t\.expected_deferred/.test(executable)) throw new Error('Unit06 associated constraint contract is incomplete');
  if (!/RI_FKey_check_ins/.test(executable) || !/RI_FKey_check_upd/.test(executable) || !/RI_FKey_noaction_upd/.test(executable) || !/RI_FKey_noaction_del/.test(executable) || !/tr\.tgconstraint=constraint_oid/.test(executable) || !/tr\.tgconstrrelid=fk_role\.expected_constr_relation/.test(executable) || !/fk_role\.expected_relation/.test(executable) || !/fk_role\.expected_tgtype/.test(executable) || !/fk_role\.function_name/.test(executable) || !/fk_role\.expected_deferrable/.test(executable) || !/fk_role\.expected_deferred/.test(executable) || !/role_count<>1/.test(executable) || !/internal_count<>4/.test(executable) || !/internal FK trigger role mismatch/.test(executable)) throw new Error('Unit06 internal FK trigger contract is incomplete');
  if (!/t\.relkind='r'\s+AND\s+NOT\s+t\.relispartition/.test(executable)) throw new Error('Unit06 unsupported partitioned relationship guard is missing');
  if (!/check_ins',5/.test(executable) || !/check_upd',17/.test(executable)) throw new Error('Unit06 PostgreSQL 17 trigger masks are incorrect');
  const roleBlock = executable.match(/FOR\s+fk_role\s+IN\s+SELECT\s+\*\s+FROM\s+\(VALUES([\s\S]*?)\)\s+fk\s*\(/i)?.[1];
  if (!roleBlock) throw new Error('Unit06 exact four-role trigger inventory is incomplete');
  const roleRows = [...roleBlock.matchAll(/\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*(\d+)\s*,\s*([^,]+)\s*,\s*([^,]+)\s*,\s*r\.expected_deferrable\s*,\s*r\.expected_deferred\s*\)/g)].map(m => m.slice(1));
  const expectedRoles = [
    ['referencing_insert_check','RI_FKey_check_ins','5','expected_child_oid','expected_parent_oid'],
    ['referencing_update_check','RI_FKey_check_upd','17','expected_child_oid','expected_parent_oid'],
    ['referenced_update_action','RI_FKey_noaction_upd','17','expected_parent_oid','expected_child_oid'],
    ['referenced_delete_action','RI_FKey_noaction_del','9','expected_parent_oid','expected_child_oid']
  ];
  if (roleRows.length !== expectedRoles.length || new Set(roleRows.map(r => r[0])).size !== expectedRoles.length || roleRows.some((row, i) => row.some((value, j) => value.trim() !== expectedRoles[i][j]))) {
    throw new Error('Unit06 exact four-role trigger inventory mismatch');
  }
  if (!/internal_count<>4/.test(executable) || !/WHERE tgconstraint=constraint_oid;/.test(executable)) throw new Error('Unit06 exact four-role trigger inventory is incomplete');
  if ((executable.match(/t\.relkind='r'\s+AND\s+NOT\s+t\.relispartition/g) || []).length !== 2) throw new Error('Unit06 ordinary relation guards are incomplete');
  if (!/c\.conparentid=0/.test(executable)) throw new Error('Unit06 inherited FK constraint guard is missing');
  if (!/Unit06 execution blocked: trusted historical-audit and Unit05 dependency-reconciliation receipt is required/.test(source)) throw new Error('Unit06 trusted prerequisite blocker missing');
  if (/current_setting\('application_name'/.test(source)) throw new Error('Unit06 uses caller-controlled prerequisite evidence');
  if (!/tgtype[^\n]*<>21/.test(source)) throw new Error('Unit06 exact trigger type is not enforced');
  if (!/FOR phase IN 1\.\.2 LOOP/.test(executable) || !/expected_validated := \(phase = 2\)/.test(executable) || !/IF phase = 1 THEN/.test(executable) || (executable.match(/END LOOP;/g) || []).length < 2) throw new Error('Unit06 two-phase control flow is incomplete');
  if (!/convalidated FROM pg_constraint WHERE oid=constraint_oid\) IS DISTINCT FROM expected_validated/.test(source)) throw new Error('Unit06 expected validation state is not phase-bound');
  if ((executable.match(/EXECUTE 'ALTER TABLE/g) || []).length !== 20) throw new Error('Unit06 validation operations are not bounded to phase one');
  if (/FOREACH name IN ARRAY/.test(source) || /WHERE conname=name AND contype='f' AND convalidated/.test(source)) throw new Error('Unit06 retains name-only post-validation enforcement');
  if (!/expected_child_types,expected_parent_types,target_index,expected_deferrable,expected_deferred/.test(source)) throw new Error('Unit06 ten-field contract aliases missing');
  if ((source.match(/company_parent_pair_uq/g) || []).length !== 6) throw new Error('Unit06 canonical backing index contract is incomplete');
  if (!sources.canonical || !sources.unit01 || !sources.unit02 || !sources.unit03 || !sources.historical) throw new Error('Unit06 mandatory source inputs are missing');
  {
    if (!sources.canonical?.includes('company_parent_pair_uq')) throw new Error('canonical company source does not define the expected backing constraint');
    if (!sources.unit01?.includes('a3_ledger_accounts_company_business_fk') || !sources.unit02?.includes('a3_ledger_accounts_company_id_uq')) throw new Error('Unit06 source comparison inputs are incomplete');
    if (!sources.unit03?.includes('a3_journal_event_company_fk') || !sources.unit03?.includes('CREATE CONSTRAINT TRIGGER a3_posted_automatic_event_event_ct')) throw new Error('Unit03 source comparison inputs are incomplete');
    if (!/expected_child_oid/.test(executable) || !/c\.conrelid=expected_child_oid/.test(executable) || !/tr\.tgrelid=expected_trigger_relation_oid/.test(executable) || !/associated_constraint/.test(executable)) throw new Error('Unit06 independent relation binding is incomplete');
    const rowMatches = [...source.matchAll(/\('([^']+)','([^']+)','([^']+)',ARRAY\[([^\]]*)\]::text\[\],ARRAY\[([^\]]*)\]::text\[\],ARRAY\[([^\]]*)\]::text\[\],ARRAY\[([^\]]*)\]::text\[\],'([^']+)',(true|false),(true|false)\)/g)];
    if (rowMatches.length !== 20) throw new Error('Unit06 relationship inventory does not contain exactly twenty parseable rows');
    const normalized = value => value.split(',').map(v => v.trim().replace(/^'|'$/g, '')).filter(Boolean);
    const rows = rowMatches.map(m => ({ child:m[1], constraint:m[2], parent:m[3], childCols:normalized(m[4]), parentCols:normalized(m[5]), childTypes:normalized(m[6]), parentTypes:normalized(m[7]), target:m[8], deferrable:m[9] === 'true', deferred:m[10] === 'true' }));
    for (const row of rows) if (row.childCols.length !== row.childTypes.length || row.parentCols.length !== row.parentTypes.length) throw new Error(`Unit06 relationship row type arity mismatch ${row.constraint}`);
    if (new Set(rows.map(r => `${r.child}:${r.constraint}`)).size !== 20) throw new Error('Unit06 validation operations are not exactly twenty distinct operations: duplicate relationship');
    const expectedOps = rows.map(r => `${r.child}:${r.constraint}`);
    if (validationOps.some(op => !expectedOps.includes(op)) || expectedOps.some(op => !validationOps.includes(op))) throw new Error('Unit06 validation operation identity mismatch');
    const declarations = [...`${sources.unit01}\n${sources.unit03}`.matchAll(/ALTER TABLE\s+(\w+)\s+ADD CONSTRAINT\s+(\w+)\s+FOREIGN KEY\s*\(([^)]+)\)\s+REFERENCES\s+(\w+)\s*\(([^)]+)\)([^;]*);/gi)].map(m => ({ child:m[1], constraint:m[2], childCols:normalized(m[3]), parent:m[4], parentCols:normalized(m[5]), tail:m[6] }));
    const declarationMap = new Map(declarations.map(d => [`${d.child}:${d.constraint}`, d]));
    for (const row of rows) {
      const d = declarationMap.get(`${row.child}:${row.constraint}`);
      if (!d || d.parent !== row.parent || d.childCols.join(',') !== row.childCols.join(',') || d.parentCols.join(',') !== row.parentCols.join(',')) throw new Error(`Unit06 source relationship mismatch ${row.constraint}`);
      const matchType = /MATCH\s+FULL/i.test(d.tail) ? 'f' : /MATCH\s+PARTIAL/i.test(d.tail) ? 'p' : 's';
      const updateAction = /ON\s+UPDATE\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i.exec(d.tail)?.[1]?.toLowerCase() ?? 'no action';
      const deleteAction = /ON\s+DELETE\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i.exec(d.tail)?.[1]?.toLowerCase() ?? 'no action';
      const deferrable = /\bDEFERRABLE\b/i.test(d.tail) && !/\bNOT\s+DEFERRABLE\b/i.test(d.tail);
      const deferred = /INITIALLY\s+DEFERRED/i.test(d.tail);
      if (matchType !== 's' || updateAction !== 'no action' || deleteAction !== 'no action' || row.deferrable !== deferrable || row.deferred !== deferred || !/NOT\s+VALID/i.test(d.tail)) throw new Error(`Unit06 source FK semantics mismatch ${row.constraint}`);
    }
    const targetText = `${sources.unit02}\n${sources.canonical}`;
    const targets = new Map();
    for (const m of targetText.matchAll(/CREATE\s+UNIQUE\s+INDEX\s+(\w+)\s+ON\s+(\w+)\s*\(([^)]+)\)([^;]*);/gi)) targets.set(m[1], { relation:m[2], columns:normalized(m[3]), partial:/\bWHERE\b/i.test(m[4]), expression:/\b[A-Z_]+\s*\(/i.test(m[3]) });
    for (const m of targetText.matchAll(/CONSTRAINT\s+(\w+)\s+UNIQUE\s*\(([^)]+)\)/gi)) targets.set(m[1], { relation:'eazinvoice_companies', columns:normalized(m[2]), partial:false, expression:false });
    for (const m of targetText.matchAll(/CREATE\s+TABLE\s+(\w+)[\s\S]*?\bid\s+\w+\s+PRIMARY\s+KEY/gi)) targets.set(`${m[1]}_pkey`, { relation:m[1], columns:['id'], partial:false, expression:false });
    for (const row of rows) {
      const target = targets.get(row.target);
      if (!target || target.relation !== row.parent || target.columns.join(',') !== row.parentCols.join(',') || target.partial || target.expression) throw new Error(`Unit06 source target identity mismatch ${row.target}`);
    }
    const expectedHistorical = new Set(['database/migrations/008_accounting_foundation.sql','database/migrations/009_accounting_journals_and_books.sql','database/migrations/013_financial_events_accounting_posting.sql','database/migrations/023_transactional_financial_persistence.sql','database/migrations/044_accounting_integrity_reversals_reconciliation.sql']);
    if (!Array.isArray(sources.historical) || sources.historical.length !== 5 || new Set(sources.historical.map(h => h?.path)).size !== 5 || sources.historical.some(h => !h || typeof h.source !== 'string' || !expectedHistorical.has(h.path))) throw new Error('Unit06 historical source set is incomplete or non-distinct');
    const historical = sources.historical.map(h => h.source).join('\n');
    if (!/CREATE\s+TABLE|ALTER\s+TABLE|CREATE\s+INDEX/i.test(historical) || !/eazinvoice_/i.test(historical)) throw new Error('Unit06 historical source is not a supported schema declaration');
    const sourceTypeEvidence = [sources.unit01, sources.unit03, sources.canonical, ...sources.historical.map(h => h.source)].join('\n');
    const typeMap = new Map();
    const addType = (relation, attribute, type, source) => { const key=`${relation.toLowerCase()}.${attribute.toLowerCase()}`; const prior=typeMap.get(key); if (prior && prior.type !== type) throw new Error(`Unit06 contradictory source type ${key}`); typeMap.set(key,{type,source}); };
    for (const m of sourceTypeEvidence.matchAll(/(?:CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?|ALTER\s+TABLE)\s+(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
      for (const line of m[2].split(/\r?\n/)) { const c=line.trim().match(/^([a-z_]\w*)\s+(text|bigint|integer|uuid|boolean|numeric(?:\([^)]*\))?)(?:\s|,|$)/i); if (c) addType(m[1],c[1],c[2].toLowerCase(),line.trim()); }
    }
    for (const m of sourceTypeEvidence.matchAll(/ALTER\s+TABLE\s+(\w+)\s+ADD\s+COLUMN(?:\s+IF\s+NOT\s+EXISTS)?\s+(\w+)\s+(text|bigint|integer|uuid|boolean|numeric(?:\([^)]*\))?)/gi)) addType(m[1],m[2],m[3].toLowerCase(),m[0]);
    if (!typeMap.size) throw new Error('Unit06 source type declarations are missing');
    for (const row of rows) {
      for (let i=0;i<row.childCols.length;i++) if (typeMap.get(`${row.child}.${row.childCols[i]}`)?.type !== row.childTypes[i]) throw new Error(`Unit06 source child type mismatch ${row.constraint}`);
      for (let i=0;i<row.parentCols.length;i++) if (typeMap.get(`${row.parent}.${row.parentCols[i]}`)?.type !== row.parentTypes[i]) throw new Error(`Unit06 source parent type mismatch ${row.constraint}`);
    }
  }
  if (/BEGIN READ ONLY/.test(source) || /ALTER TABLE [^p]/.test(source)) throw new Error('Unit06 contains an invalid execution boundary or unqualified relation');
  return true;
}

if (process.argv[1] && process.argv[1].endsWith('a3-unit05-source-validator.mjs')) {
  const file = process.argv[2];
  if (!file) throw new Error('source path required');
  validateUnit05Source(fs.readFileSync(file, 'utf8'));
  process.stdout.write('A3_UNIT05_SOURCE_VALID\n');
}
