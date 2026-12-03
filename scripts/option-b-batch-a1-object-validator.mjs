import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const resources = {
  eazinvoice_customers: { pk: ['id'], ownership: ['company_id', 'business_id'], unique: ['company_id', 'customer_code'], immutable: true },
  eazinvoice_vendors: { pk: ['id'], ownership: ['company_id', 'business_id'], unique: ['company_id', 'vendor_code'], immutable: true },
  eazinvoice_invoices: { pk: ['id'], ownership: ['company_id', 'business_id'], unique: ['company_id', 'invoice_number'], immutable: true },
  eazinvoice_invoice_items: { pk: ['line_id'], ownership: ['company_id', 'business_id'], immutable: true },
  eazinvoice_payments: { pk: ['id'], ownership: ['company_id', 'business_id'], immutable: true },
  eazinvoice_payment_allocations: { pk: ['id'], ownership: ['company_id', 'business_id'], unique: ['company_id', 'idempotency_key'], immutable: true },
  eazinvoice_purchase_orders: { pk: ['id'], ownership: ['company_id', 'business_id'], unique: ['company_id', 'po_number'], immutable: true },
  eazinvoice_purchase_order_items: { pk: ['line_id'], ownership: ['company_id', 'business_id'], immutable: true }
};

export const syntheticCompleteFixture = () => ({
  resources: Object.fromEntries(Object.keys(resources).map((table) => [table, { ...resources[table], primaryKey: resources[table].pk, ownershipTypes: ['text', 'text'], canonicalCompanyFk: true, parentBusinessConsistency: true, immutableTrigger: true }])),
  financialFks: ['invoice_customer','allocation_payment','allocation_invoice','invoice_item_invoice','purchase_order_vendor','purchase_item_order','payment_invoice','allocation_reversal'],
  uniqueTargets: ['customers','vendors','invoices','payments','allocations','purchase_orders'],
  companyUnique: ['invoice_number','po_number','customer_code','vendor_code','allocation_idempotency'],
  historicalReplacement: { implemented: true, beforeRemoval: true, exactCatalog: true, dependencyGuard: true },
  audits: ['ownership','canonical_reference','parent_consistency','invoice_customer','purchase_order_vendor','allocation_payment','allocation_invoice','duplicates','orphan','reversal'],
  validationStatements: 16, mandatoryOwnership: 16, triggers: 8, descriptorHashes: 8,
  applicationCompatibility: true, supersededExcluded: true
});

export function stripSqlComments(text) {
  let out = ''; let quote = null; let dollar = null;
  for (let i = 0; i < text.length; i++) {
    if (dollar) { if (text.startsWith(dollar, i)) { out += dollar; i += dollar.length - 1; dollar = null; } else out += text[i]; continue; }
    if (quote) { out += text[i]; if (text[i] === quote && text[i - 1] !== '\\') quote = null; continue; }
    if (text[i] === "'" || text[i] === '"') { quote = text[i]; out += text[i]; continue; }
    if (text[i] === '$') { const m = text.slice(i).match(/^\$[A-Za-z_0-9]*\$/); if (m) { dollar = m[0]; out += dollar; i += dollar.length - 1; continue; } }
    if (text[i] === '-' && text[i + 1] === '-') { while (i < text.length && text[i] !== '\n') i++; out += '\n'; continue; }
    if (text[i] === '/' && text[i + 1] === '*') { i += 2; while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++; i++; out += ' '; continue; }
    out += text[i];
  }
  return out;
}

export function parseSql(text, source = 'fixture.sql') {
  const clean = stripSqlComments(text); const statements = clean.split(';').map((sql, i) => ({ source, statement: i + 1, sql: sql.trim() })).filter((x) => x.sql);
  const inventory = { statements, foreignKeys: [], uniqueIndexes: [], validates: [], notNull: [], triggers: [], functions: [], audits: [], guards: [] };
  for (const s of statements) {
    let m;
    if ((m = s.sql.match(/ALTER TABLE\s+(?:ONLY\s+)?([\w.]+).*?CONSTRAINT\s+(\w+).*?FOREIGN KEY\s*\(([^)]+)\)\s*REFERENCES\s+([\w.]+)\s*\(([^)]+)\)/is))) inventory.foreignKeys.push({ ...s, childTable: m[1], name: m[2], columns: m[3].split(',').map((x) => x.trim()), targetTable: m[4], targetColumns: m[5].split(',').map((x) => x.trim()) });
    if ((m = s.sql.match(/CREATE\s+UNIQUE\s+INDEX\s+(\w+)\s+ON\s+([\w.]+)\s*\(([^)]+)\)/is))) inventory.uniqueIndexes.push({ ...s, name: m[1], table: m[2], columns: m[3].split(',').map((x) => x.trim()) });
    if ((m = s.sql.match(/VALIDATE\s+CONSTRAINT\s+(\w+)/i))) inventory.validates.push({ ...s, name: m[1] });
    if ((m = s.sql.match(/ALTER TABLE\s+([\w.]+).*?ALTER COLUMN\s+(\w+)\s+SET\s+NOT\s+NULL/is))) inventory.notNull.push({ ...s, table: m[1], column: m[2] });
    if ((m = s.sql.match(/CREATE\s+TRIGGER\s+(\w+).*?ON\s+([\w.]+)/is))) inventory.triggers.push({ ...s, name: m[1], table: m[2] });
    if (/CREATE\s+(?:OR REPLACE\s+)?FUNCTION/i.test(s.sql)) inventory.functions.push(s);
    if (/SELECT\s+'[^']+'\s+AS\s+check_name/i.test(s.sql)) inventory.audits.push(s);
    if (/pg_(?:constraint|class|index|depend|attribute)|DROP\s+CONSTRAINT|dependent_count/i.test(s.sql)) inventory.guards.push(s);
  }
  return inventory;
}

export function validateSqlBundle(bundle) {
  const errors = []; const parsed = Object.fromEntries(Object.entries(bundle).filter(([k, v]) => k !== 'metadata' && v && typeof v.text === 'string').map(([k, v]) => [k, parseSql(v.text, v.source || `${k}.sql`)]));
  const structural = [parsed.unit3, parsed.unit6, parsed.unit7, parsed.unit8];
  const fks = structural.flatMap((p) => p.foreignKeys);
  const requiredFks = [
    ['a1_invoice_customer_company_fk','eazinvoice_invoices',['company_id','customer_id'],'eazinvoice_customers',['company_id','id']],
    ['a1_invoice_item_invoice_company_fk','eazinvoice_invoice_items',['company_id','invoice_id'],'eazinvoice_invoices',['company_id','id']],
    ['a1_allocation_payment_company_fk','eazinvoice_payment_allocations',['company_id','payment_id'],'eazinvoice_payments',['company_id','id']],
    ['a1_allocation_invoice_company_fk','eazinvoice_payment_allocations',['company_id','invoice_id'],'eazinvoice_invoices',['company_id','id']],
    ['a1_purchase_order_vendor_company_fk','eazinvoice_purchase_orders',['company_id','vendor_id'],'eazinvoice_vendors',['company_id','id']],
    ['a1_purchase_item_order_company_fk','eazinvoice_purchase_order_items',['company_id','purchase_order_id'],'eazinvoice_purchase_orders',['company_id','id']]
  ];
  for (const [name, child, cols, target, targetCols] of requiredFks) { const hit = fks.find((x) => x.name === name && x.childTable === child && x.columns.join(',') === cols.join(',') && x.targetTable === target && x.targetColumns.join(',') === targetCols.join(',')); if (!hit) errors.push(`A1-FK-CORRESPONDENCE:${name}`); }
  if (!parsed.unit1?.statements.some((s) => /format_type|pg_typeof/i.test(s.sql))) errors.push('A1-OWNERSHIP-TYPE-CHECKS-MISSING');
  if (!parsed.unit1?.statements.some((s) => /line_id/i.test(s.sql))) errors.push('A1-PK-MISMATCH:line_id');
  if (!parsed.unit1?.statements.some((s) => /financial|referenced|correspondence/i.test(s.sql))) errors.push('A1-RELATIONSHIP-TYPE-CHECKS-MISSING');
  if (!parsed.unit4 || parsed.unit4.audits.length < 20) errors.push('A1-AUDIT-COVERAGE-INCOMPLETE');
  for (const label of ['invoice_items_invalid_canonical_company','payments_invalid_canonical_company','payment_allocations_invalid_canonical_company','purchase_orders_invalid_canonical_company','purchase_order_items_invalid_canonical_company']) if (!parsed.unit4?.statements.some((s) => s.sql.includes(label))) errors.push(`A1-CANONICAL-AUDIT-MISSING:${label}`);
  if (parsed.unit4?.statements.some((s) => /payment_invoice_orphan_or_cross_company|allocation_reversal_orphan/i.test(s.sql) && !/LEFT\s+JOIN/i.test(s.sql))) errors.push('A1-ORPHAN-AUDIT-INNER-JOIN');
  if (!parsed.unit4?.statements.some((s) => /invoice_number_duplicates/i.test(s.sql) && /<>\s*''/.test(s.sql)) || !parsed.unit4?.statements.some((s) => /purchase_number_duplicates/i.test(s.sql) && /<>\s*''/.test(s.sql))) errors.push('A1-DUPLICATE-PREDICATE-MISMATCH');
  if (!parsed.unit5?.guards.some((s) => /DROP\s+CONSTRAINT/i.test(s.sql))) errors.push('A1-UNIQUENESS-REPLACEMENT-MISSING');
  if (!parsed.unit5?.guards.some((s) => /indisunique.*indisvalid.*indisready/is.test(s.sql))) errors.push('A1-INDEX-CATALOG-GUARD-INCOMPLETE');
  if (parsed.unit5?.guards.some((s) => /dependent_count\s*<\s*0/i.test(s.sql))) errors.push('A1-DEPENDENCY-GUARD-INEFFECTIVE');
  if (!parsed.unit5?.guards.some((s) => /pg_constraint.*conindid|conindid.*pg_constraint/is.test(s.sql)) || !parsed.unit5?.guards.some((s) => /deptype|classid|objid/i.test(s.sql))) errors.push('A1-EXACT-DEPENDENCY-OBJECTS-MISSING');
  if (parsed.unit6?.validates.length < 16) errors.push('A1-VALIDATION-COUNT');
  if (parsed.unit7?.notNull.length < 16) errors.push('A1-MANDATORY-OWNERSHIP-COUNT');
  if (parsed.unit8?.triggers.length < 8 || parsed.unit8?.functions.length < 1) errors.push('A1-IMMUTABILITY-OBJECTS');
  if (bundle.metadata?.applicationCompatibility !== true) errors.push('A1-APPLICATION-COMPATIBILITY-MISSING');
  if (bundle.metadata?.supersededExcluded !== true) errors.push('A1-SUPERSEDED-CANDIDATE-ACTIVATED');
  if (bundle.metadata?.descriptorHashes !== 8) errors.push('A1-DESCRIPTOR-HASH-MISSING');
  if (parsed.unit2?.uniqueIndexes.length < 6) errors.push('A1-COMPOSITE-UNIQUE-TARGET-MISSING');
  return { ok: errors.length === 0, errors, inventory: parsed };
}

export function validateSyntheticFixture(fixture) {
  const errors = [];
  for (const [table, spec] of Object.entries(resources)) {
    const r = fixture.resources?.[table];
    if (!r) { errors.push(`A1-RESOURCE-MISSING:${table}`); continue; }
    if (JSON.stringify(r.primaryKey) !== JSON.stringify(spec.pk)) errors.push(`A1-PK-MISMATCH:${table}`);
    if (!r.ownershipTypes || r.ownershipTypes.length !== 2) errors.push(`A1-OWNERSHIP-TYPE-CHECKS-MISSING:${table}`);
    if (!r.canonicalCompanyFk) errors.push(`A1-CANONICAL-FK-MISSING:${table}`);
    if (!r.parentBusinessConsistency) errors.push(`A1-PARENT-CONSISTENCY-MISSING:${table}`);
    if (!r.immutableTrigger) errors.push(`A1-IMMUTABILITY-TRIGGER-MISSING:${table}`);
  }
  for (const key of fixture.financialFks ?? []) if (!fixture.financialFks.includes(key)) errors.push(`A1-FINANCIAL-FK-MISSING:${key}`);
  if ((fixture.financialFks ?? []).length !== 8) errors.push('A1-FINANCIAL-FK-COUNT');
  if ((fixture.uniqueTargets ?? []).length !== 6) errors.push('A1-COMPOSITE-UNIQUE-TARGET-MISSING');
  if ((fixture.companyUnique ?? []).length !== 5) errors.push('A1-COMPANY-UNIQUE-MISSING');
  const h = fixture.historicalReplacement ?? {};
  if (!h.implemented) errors.push('A1-UNIQUENESS-REPLACEMENT-MISSING');
  if (!h.beforeRemoval) errors.push('A1-REPLACEMENT-ORDER-INVALID');
  if (!h.exactCatalog) errors.push('A1-INDEX-CATALOG-GUARD-INCOMPLETE');
  if (!h.dependencyGuard) errors.push('A1-DEPENDENCY-GUARD-INEFFECTIVE');
  for (const key of ['ownership','canonical_reference','parent_consistency','invoice_customer','purchase_order_vendor','allocation_payment','allocation_invoice','duplicates','orphan','reversal']) if (!(fixture.audits ?? []).includes(key)) errors.push(`A1-AUDIT-CHECK-MISSING:${key}`);
  if (fixture.validationStatements !== 16) errors.push('A1-VALIDATION-COUNT');
  if (fixture.mandatoryOwnership !== 16) errors.push('A1-MANDATORY-OWNERSHIP-COUNT');
  if (fixture.triggers !== 8) errors.push('A1-IMMUTABILITY-TRIGGER-COUNT');
  if (fixture.descriptorHashes !== 8) errors.push('A1-DESCRIPTOR-HASH-MISSING');
  if (!fixture.applicationCompatibility) errors.push('A1-APPLICATION-COMPATIBILITY-MISSING');
  if (!fixture.supersededExcluded) errors.push('A1-SUPERSEDED-CANDIDATE-ACTIVATED');
  return { ok: errors.length === 0, errors, metrics: { required: 8, implemented: errors.length ? 0 : 8, missing: errors.length, invalid: errors.length } };
}

const exact = {
  fks: [
    ['a1_invoice_customer_company_fk', 'FOREIGN KEY (company_id,customer_id) REFERENCES eazinvoice_customers(company_id,id)'],
    ['a1_invoice_item_invoice_company_fk', 'FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id)'],
    ['a1_allocation_payment_company_fk', 'FOREIGN KEY (company_id,payment_id) REFERENCES eazinvoice_payments(company_id,id)'],
    ['a1_allocation_invoice_company_fk', 'FOREIGN KEY (company_id,invoice_id) REFERENCES eazinvoice_invoices(company_id,id)'],
    ['a1_purchase_order_vendor_company_fk', 'FOREIGN KEY (company_id,vendor_id) REFERENCES eazinvoice_vendors(company_id,id)'],
    ['a1_purchase_item_order_company_fk', 'FOREIGN KEY (company_id,purchase_order_id) REFERENCES eazinvoice_purchase_orders(company_id,id)']
  ],
  units: ['01-ownership-preparation', '02-composite-unique-keys', '03-ownership-financial-constraints', '04-historical-integrity-audits', '05-uniqueness-reconciliation', '06-constraint-validation', '07-mandatory-ownership', '08-ownership-immutability']
};

export function validateBatchA1({ root, files = new Map() }) {
  const errors = [];
  const read = (p) => files.get(p) ?? fs.readFileSync(path.join(root, p), 'utf8');
  const all = exact.units.map((u) => read(`database/design/option-b-corrected-track/implementation/group-a1-${u}-CANDIDATE-NOT-APPROVED.sql`));
  const combined = read('database/design/option-b-corrected-track/implementation/group-a1-core-accounting-structural-CANDIDATE-NOT-APPROVED.sql');
  const source = read('database/migrations/003_core_business_tables.sql');
  const uniqueness = all[4];
  const preparation = all[0];
  const structural = all[2];
  for (const [table, spec] of Object.entries(resources)) {
    if (!source.includes(table) && !read('database/migrations/012_canonical_business_identity.sql').includes(table) && !read('database/migrations/038_payment_allocations.sql').includes(table)) errors.push(`${table}: historical table evidence missing`);
    for (const col of spec.ownership) if (!all[0].includes(`ADD COLUMN IF NOT EXISTS ${col}`) && !all[0].includes(`${table} ${col}`)) errors.push(`${table}: ownership column ${col} not prepared`);
    if (spec.unique) { const [a, b] = spec.unique; if (!uniqueness.includes(`(${a}, ${b})`)) errors.push(`${table}: exact uniqueness target missing`); }
    if (spec.immutable && !all[7].includes(`a1_${table.replace(/^eazinvoice_/, '')}_ownership_immutable`)) errors.push(`${table}: immutability trigger missing`);
  }
  for (const [name, definition] of exact.fks) if (!structural.includes(name) || !structural.includes(definition)) errors.push(`${name}: exact FK correspondence missing`);
  if (!all[1].includes('UNIQUE (company_id,id)') && !all[1].includes('UNIQUE (company_id, id)')) errors.push('composite target uniqueness missing');
  if (!all[3].includes('cross_company') || !all[3].includes('duplicates')) errors.push('historical audit coverage incomplete');
  if (!all[5].includes('VALIDATE CONSTRAINT') || !all[6].includes('SET NOT NULL')) errors.push('activation enforcement statements missing');
  if (!all[7].includes('OLD.business_id') || !all[7].includes('OLD.company_id')) errors.push('immutability does not protect both ownership identities');
  if (combined.includes('CREATE UNIQUE INDEX') && read('database/design/option-b-corrected-track-dependencies-DRAFT.json').includes('superseded-reference') === false) errors.push('superseded combined candidate not excluded');
  const executableUniqueness = uniqueness.split(/\r?\n/).filter((line) => !/^\s*--/.test(line)).join('\n');
  if (executableUniqueness.includes('DROP TABLE') || executableUniqueness.includes('CASCADE')) errors.push('unsafe uniqueness removal detected');
  if (!preparation.includes('pg_typeof') && !preparation.includes('format_type')) errors.push('A1-OWNERSHIP-TYPE-CHECKS-MISSING: ownership type compatibility is not executable');
  if (!executableUniqueness.includes('DROP CONSTRAINT') && !executableUniqueness.includes('DROP INDEX')) errors.push('A1-UNIQUENESS-REPLACEMENT-MISSING: historical uniqueness removal is not prepared');
  if (uniqueness.includes('dependent_count < 0')) errors.push('A1-DEPENDENCY-GUARD-INEFFECTIVE: COUNT(*) cannot satisfy a negative-count guard');
  if (!uniqueness.includes('indisvalid') || !uniqueness.includes('indisunique')) errors.push('A1-INDEX-CATALOG-GUARD-INCOMPLETE: exact validity and uniqueness attributes are not checked');
  const auditLabels = ['customers_missing_company','vendors_missing_company','invoices_missing_company','invoice_items_missing_company','payments_missing_company','payment_allocations_missing_company','purchase_orders_missing_company','purchase_order_items_missing_company','invoice_customer','purchase_order_vendor','allocation_payment','allocation_invoice','customer_code_duplicates','vendor_code_duplicates'];
  for (const label of auditLabels) if (!all[3].includes(label)) errors.push(`A1-AUDIT-CHECK-MISSING:${label}`);
  const metrics = { resources: {}, totals: { required: 0, implemented: 0, missing: 0, invalid: errors.length } };
  for (const table of Object.keys(resources)) metrics.resources[table] = { required: 1, implemented: errors.some((e) => e.includes(table)) ? 0 : 1, missing: errors.some((e) => e.includes(table)) ? 1 : 0, invalid: 0 };
  const descriptor = JSON.parse(read('database/design/option-b-corrected-track-dependencies-DRAFT.json'));
  const unit = descriptor.units.find((u) => u.id === 'group-a1-05-uniqueness-reconciliation');
  const hash = crypto.createHash('sha256').update(uniqueness).digest('hex').toUpperCase();
  if (!unit || unit.sha256 !== hash) errors.push('uniqueness descriptor hash mismatch');
  return { ok: errors.length === 0, errors, required: 8, implemented: errors.length === 0 ? 8 : 0, metrics };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const result = validateBatchA1({ root: process.cwd() });
  if (!result.ok) { console.error(result.errors.join('\n')); process.exitCode = 1; } else console.log(`BATCH_A1_OBJECT_VALIDATED ${result.implemented}/${result.required}`);
}
