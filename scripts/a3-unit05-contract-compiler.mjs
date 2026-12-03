import fs from 'node:fs';
import crypto from 'node:crypto';

export const CONTRACT_PATH = 'docs/EAZINVOICE-WP01-U05-FK-CONTRACT-HISTORICAL-VERIFIED-V1.0.json';
export const CONTRACT_SHA256 = '27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6';

const REQUIRED_RELATION_FIELDS = ['constraint_name','schema','child_relation','parent_relation','child_attributes','parent_attributes','child_attribute_types','parent_attribute_types','child_attribute_nullability','parent_attribute_nullability','supporting_index_name','match_type','update_action','delete_action','deferrable','initially_deferred','validation_state','conpfeqop','conppeqop','conffeqop'];
const REQUIRED_DEPENDENCY_FIELDS = ['classid','objid','objsubid','refclassid','refobjid','refobjsubid','deptype'];
const REQUIRED_TRIGGER_FIELDS = ['role','symbolic_identity','function','namespace','event_mask','timing','row_level','owning_relation','opposite_relation','constraint_association','index_association','internal','enabled','deferrable','initially_deferred','expected_count'];

function requireFields(value, fields, label) {
  if (!value || typeof value !== 'object') throw new Error(`Unit05 ${label} declaration is not an object`);
  for (const field of fields) if (!(field in value)) throw new Error(`Unit05 ${label} declaration is missing ${field}`);
}

function validateRelation(relation, label) {
  requireFields(relation, REQUIRED_RELATION_FIELDS, label);
  const widths = [relation.child_attributes, relation.parent_attributes, relation.child_attribute_types, relation.parent_attribute_types, relation.child_attribute_nullability, relation.parent_attribute_nullability, relation.conpfeqop, relation.conppeqop, relation.conffeqop].map(x => Array.isArray(x) ? x.length : -1);
  if (widths.some(width => width < 1) || new Set(widths).size !== 1) throw new Error(`Unit05 ${label} relationship arrays have inconsistent widths`);
  if (!/^(NO ACTION|RESTRICT|CASCADE|SET NULL|SET DEFAULT)$/.test(relation.update_action) || !/^(NO ACTION|RESTRICT|CASCADE|SET NULL|SET DEFAULT)$/.test(relation.delete_action)) throw new Error(`Unit05 ${label} action is unsupported`);
  if (!['S','F','P'].includes(relation.match_type) || !['VALID','NOT VALID'].includes(relation.validation_state)) throw new Error(`Unit05 ${label} relationship semantics are unsupported`);
  for (const dependency of relation.outgoing_dependencies ?? []) requireFields(dependency, REQUIRED_DEPENDENCY_FIELDS, `${label} outgoing`);
  for (const dependency of relation.incoming_dependencies ?? []) requireFields(dependency, REQUIRED_DEPENDENCY_FIELDS, `${label} incoming`);
  for (const trigger of relation.trigger_roles ?? []) requireFields(trigger, REQUIRED_TRIGGER_FIELDS, `${label} trigger`);
}

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

export function renderUnit05ExpectedState(compiled) {
  const declarations = [
    ...compiled.present.map((r) => ({kind:'present_relationship', identity:r.constraint_name, value:r})),
    ...compiled.absent.map((r) => ({kind:'expected_absent_relationship', identity:r.constraint_name, value:r})),
    ...compiled.outgoing.map((d, index) => ({kind:'outgoing_dependency', identity:`${index}:${d.objid}:${d.refobjid}:${d.refobjsubid}`, value:d})),
    ...compiled.incoming.map((d, index) => ({kind:'incoming_dependency', identity:`${index}:${d.objid}:${d.refobjid}`, value:d})),
    ...compiled.triggerRoles.map((t) => ({kind:'trigger_role', identity:t.symbolic_identity, value:t}))
  ];
  return declarations.map((d) => `-- U05_EXPECTED_STATE ${d.kind} ${d.identity} ${stable(d.value)}`).join('\n');
}

// Render the fixed seven-field outgoing tuples as executable typed VALUES rows.
export function renderUnit05OutgoingRows(compiled) {
  const ident = /^[a-z][a-z0-9_]*$/;
  const quote = v => "'" + v.replaceAll("'", "''") + "'::text";
  return compiled.outgoing.map((d, i) => {
    const object = /^constraint:([a-z0-9_]+)\.([a-z0-9_]+):([a-z0-9_]+)$/.exec(d.objid);
    const ref = /^(relation|index):([a-z0-9_]+)\.([a-z0-9_]+)$/.exec(d.refobjid);
    const attr = /^attnum:([a-z0-9_]+)\.([a-z0-9_]+)\.([a-z0-9_]+)$/.exec(d.refobjsubid);
    if (d.classid !== 'pg_constraint' || d.refclassid !== 'pg_class' || d.objsubid !== 0 || !object || !ref || !object.slice(1).every(x=>ident.test(x)) || !ref.slice(2).every(x=>ident.test(x)) || !['a','n'].includes(d.deptype) || (ref[1]==='index' ? d.refobjsubid!==0 : !attr || attr[1]!==ref[2] || attr[2]!==ref[3] || !ident.test(attr[3]))) throw new Error(`Unsupported outgoing declaration ${i+1}`);
    return `    (${i+1}::integer,${quote(d.classid)},${quote(d.objid)},${d.objsubid}::integer,${quote(d.refclassid)},${quote(d.refobjid)},${quote(String(d.refobjsubid))},${quote(d.deptype)})`;
  }).join(',\n');
}

export function compileUnit05Contract(contractBytes) {
  const digest = crypto.createHash('sha256').update(contractBytes).digest('hex').toUpperCase();
  if (digest !== CONTRACT_SHA256) throw new Error('Unit05 approved contract checksum mismatch');
  const contract = JSON.parse(contractBytes);
  const present = contract.present_relationships ?? [];
  const absent = contract.expected_absent_legacy_relationships ?? [];
  const outgoing = present.flatMap(r => r.outgoing_dependencies ?? []);
  const incoming = present.flatMap(r => r.incoming_dependencies ?? []);
  const roles = present.flatMap(r => r.trigger_roles ?? []);
  if (present.length !== 8 || absent.length !== 4 || outgoing.length !== 40 || incoming.length !== 32 || roles.length !== 32) throw new Error('Unit05 approved contract inventory counts are invalid');
  present.forEach((r, i) => validateRelation(r, `present[${i}]`));
  absent.forEach((r, i) => { if (!r.constraint_name || !r.child_relation || !r.parent_relation) throw new Error(`Unit05 absent[${i}] declaration is incomplete`); });
  const key = x => JSON.stringify(x);
  for (const [name, values] of Object.entries({present, absent, outgoing, incoming, roles})) if (new Set(values.map(key)).size !== values.length) throw new Error(`Unit05 duplicate ${name} declaration`);
  const compiled = {
    contractSha256: digest,
    present: structuredClone(present),
    absent: structuredClone(absent),
    outgoing: structuredClone(outgoing),
    incoming: structuredClone(incoming),
    triggerRoles: structuredClone(roles),
    expectedCounts: {present:8, absent:4, outgoing:40, incoming:32, triggerRoles:32}
  };
  const expectedState = renderUnit05ExpectedState(compiled);
  return Object.freeze({...compiled, expectedState, expectedStateSha256: crypto.createHash('sha256').update(expectedState).digest('hex').toUpperCase()});
}

if (process.argv[1]?.endsWith('a3-unit05-contract-compiler.mjs')) {
  const bytes = fs.readFileSync(process.argv[2] ?? CONTRACT_PATH);
  const compiled = compileUnit05Contract(bytes);
  process.stdout.write(JSON.stringify({contractSha256: compiled.contractSha256, expectedCounts: compiled.expectedCounts, expectedStateSha256: compiled.expectedStateSha256}) + '\n');
}

export function renderUnit05Remaining(compiled) {
 return {sem:compiled.present.map(r=>({identity:r.trigger_roles[0].constraint_association,child_cols:r.child_attributes,parent_cols:r.parent_attributes,child_nullable:r.child_attribute_nullability,parent_nullable:r.parent_attribute_nullability,pf:r.conpfeqop,pp:r.conppeqop,ff:r.conffeqop})),roles:compiled.triggerRoles,incoming:compiled.incoming};
}
